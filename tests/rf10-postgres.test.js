// Opt-in; usa somente banco local isolado e apaga apenas os registros criados aqui.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

test('RF10 PostgreSQL: cadastro → login → avaliar → editar → excluir', {
  skip: process.env.RUN_POSTGRES_TESTS !== '1',
}, async t => {
  require('dotenv').config();
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
  assert.equal(url.pathname, '/guia_rf06_test', 'Utilize apenas o banco isolado de testes');
  process.env.NODE_ENV = 'test';
  const { pool } = require('../src/db');
  const app = require('../src/server');
  const prefixo = `rf10-${randomUUID()}`;
  const emails = [0, 1, 2].map(i => `${prefixo}-${i}@exemplo.com`);
  const senha = 'sol12345';
  let categoriaId, localId, servidor;
  t.after(async () => {
    if (servidor) await new Promise(resolve => servidor.close(resolve));
    try {
      if (localId) await pool.query('DELETE FROM estabelecimentos WHERE id = $1', [localId]);
      if (categoriaId) await pool.query('DELETE FROM categorias WHERE id = $1', [categoriaId]);
      await pool.query('DELETE FROM usuarios WHERE email = ANY($1::text[])', [emails]);
    } finally { await pool.end(); }
  });
  categoriaId = (await pool.query('INSERT INTO categorias (nome) VALUES ($1) RETURNING id', [prefixo])).rows[0].id;
  localId = (await pool.query(
    `INSERT INTO estabelecimentos (nome, descricao, endereco, horario, faixa_preco, categoria_id)
     VALUES ($1, 'Teste RF10', 'Endereço fictício', '11h às 22h', '$$', $2) RETURNING id`,
    [prefixo, categoriaId]
  )).rows[0].id;
  servidor = app.listen(0, '127.0.0.1');
  await new Promise(resolve => servidor.once('listening', resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (rota, { method = 'GET', corpo, cookie } = {}) => fetch(base + rota, {
    method, headers: { ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const cookies = [], ids = [];
  const detalhes = async cookie => {
    const resposta = await pedir(`/api/estabelecimentos/${localId}`, { cookie });
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('cache-control'), 'no-store');
    return resposta.json();
  };
  const registro = async id => (await pool.query('SELECT * FROM avaliacoes WHERE id = $1', [id])).rows[0];
  let avaliacaoId, outraId;

  await t.test('RF05/RF06/RF07 reais: duas pessoas com o mesmo primeiro nome e um admin', async () => {
    for (let i = 0; i < emails.length; i++) {
      const cadastro = await pedir('/api/usuarios', { method: 'POST', corpo: {
        nome: i === 2 ? 'Admin Teste' : 'Marina Teste', email: emails[i], senha, confirmarSenha: senha,
      } });
      assert.equal(cadastro.status, 201);
      ids.push((await cadastro.json()).usuario.id);
      if (i === 2) await pool.query("UPDATE usuarios SET perfil = 'admin' WHERE id = $1", [ids[i]]);
      const login = await pedir('/api/auth/login', { method: 'POST', corpo: { email: emails[i], senha } });
      assert.equal(login.status, 200);
      cookies.push(login.headers.get('set-cookie').split(';')[0]);
    }
    for (let i = 0; i < 2; i++) {
      const criada = await pedir(`/api/estabelecimentos/${localId}/avaliacoes`, {
        method: 'POST', cookie: cookies[i], corpo: { nota: i ? 2 : 4, comentario: 'Comentário original' },
      });
      assert.equal(criada.status, 201);
      const id = (await criada.json()).id;
      if (i === 0) avaliacaoId = id; else outraId = id;
    }
    assert.equal((await detalhes()).media, 3);
  });

  await t.test('sinaliza propriedade sem expor ID do autor e bloqueia alterações alheias', async () => {
    const antes = await registro(avaliacaoId);
    for (const [cookie, permitido] of [[undefined, false], [cookies[0], true], [cookies[1], false], [cookies[2], false]]) {
      const dados = await detalhes(cookie);
      const propria = dados.avaliacoes.find(a => a.id === avaliacaoId);
      assert.equal(propria.pode_editar, permitido);
      assert.equal(propria.usuario_id, undefined);
      assert.equal(propria.email, undefined);
      if (!permitido) {
        for (const method of ['PUT', 'DELETE']) {
          const resposta = await pedir(`/api/avaliacoes/${avaliacaoId}`, {
            method, cookie, corpo: { nota: 5, comentario: 'Ataque', usuario_id: ids[0] },
          });
          assert.equal(resposta.status, cookie ? 403 : 401);
          if (cookie) assert.deepEqual(await resposta.json(), { erro: 'Acesso negado' });
        }
      }
    }
    assert.deepEqual(await registro(avaliacaoId), antes);
    assert.equal((await detalhes(cookies[1])).avaliacoes.find(a => a.id === outraId).pode_editar, true);
  });

  await t.test('dados inválidos não modificam nada; edição válida mantém autoria e recalcula médias', async () => {
    const antes = await registro(avaliacaoId);
    for (const corpo of [{ nota: 6, comentario: 'Bom' }, { nota: 4.5, comentario: 'Bom' },
      { nota: true, comentario: 'Bom' }, { nota: 5, comentario: '  ' }]) {
      const resposta = await pedir(`/api/avaliacoes/${avaliacaoId}`, { method: 'PUT', cookie: cookies[0], corpo });
      assert.equal(resposta.status, 400);
    }
    assert.deepEqual(await registro(avaliacaoId), antes);
    const comentario = "  Ótima torta de camarão; ' SQL <b>texto</b>  ";
    const resposta = await pedir(`/api/avaliacoes/${avaliacaoId}`, { method: 'PUT', cookie: cookies[0], corpo: {
      nota: '5', comentario, usuario_id: ids[1], estabelecimento_id: 999, data: '2000-01-01',
    } });
    assert.equal(resposta.status, 200);
    assert.equal((await resposta.json()).nota, 5);
    const depois = await registro(avaliacaoId);
    assert.equal(depois.usuario_id, antes.usuario_id);
    assert.equal(depois.estabelecimento_id, antes.estabelecimento_id);
    assert.deepEqual(depois.data, antes.data);
    assert.equal(depois.comentario, comentario.trim());
    assert.equal((await detalhes()).media, 3.5);
    const lista = await (await pedir(`/api/estabelecimentos?busca=${prefixo}`)).json();
    assert.equal(lista[0].media, 3.5);
    assert.equal(lista[0].total_avaliacoes, 2);
    const duplicada = await pedir(`/api/estabelecimentos/${localId}/avaliacoes`, {
      method: 'POST', cookie: cookies[0], corpo: { nota: 4, comentario: 'Duplicada' },
    });
    assert.equal(duplicada.status, 409);
  });

  await t.test('DELETE remove só a própria; última remoção deixa média null e permite avaliar de novo', async () => {
    const outraAntes = await registro(outraId);
    const resposta = await pedir(`/api/avaliacoes/${avaliacaoId}`, { method: 'DELETE', cookie: cookies[0] });
    assert.equal(resposta.status, 200);
    assert.deepEqual(await resposta.json(), { status: 'ok' });
    assert.equal(await registro(avaliacaoId), undefined);
    assert.deepEqual(await registro(outraId), outraAntes);
    assert.equal((await detalhes()).media, 2);
    assert.equal((await detalhes()).total_avaliacoes, 1);
    for (const method of ['PUT', 'DELETE']) {
      const inexistente = await pedir(`/api/avaliacoes/${avaliacaoId}`, {
        method, cookie: cookies[0], corpo: { nota: 5, comentario: 'Bom' },
      });
      assert.equal(inexistente.status, 404);
    }
    assert.equal((await pedir(`/api/avaliacoes/${outraId}`, { method: 'DELETE', cookie: cookies[1] })).status, 200);
    const vazio = await detalhes();
    assert.equal(vazio.media, null); assert.equal(vazio.total_avaliacoes, 0);
    assert.deepEqual(vazio.avaliacoes, []);
    const nova = await pedir(`/api/estabelecimentos/${localId}/avaliacoes`, {
      method: 'POST', cookie: cookies[0], corpo: { nota: 4, comentario: 'Voltei ao restaurante' },
    });
    assert.equal(nova.status, 201);
    avaliacaoId = (await nova.json()).id;
  });

  await t.test('logout invalida permissão e bloqueia PUT/DELETE com cookie antigo', async () => {
    const antes = await registro(avaliacaoId);
    assert.equal((await pedir('/api/auth/logout', { method: 'POST', cookie: cookies[0] })).status, 200);
    for (const method of ['PUT', 'DELETE']) {
      assert.equal((await pedir(`/api/avaliacoes/${avaliacaoId}`, {
        method, cookie: cookies[0], corpo: { nota: 5, comentario: 'Não pode' },
      })).status, 401);
    }
    assert.equal((await detalhes(cookies[0])).avaliacoes[0].pode_editar, false);
    assert.deepEqual(await registro(avaliacaoId), antes);
  });
});

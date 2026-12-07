const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.SESSION_SECRET = 'chave-exclusiva-testes-rf10';
process.env.NODE_ENV = 'test';
const db = require('../src/db');
const usuarios = require('../src/models/usuarios');
const app = require('../src/server');

async function iniciar(t) {
  const consultarOriginal = db.consultar;
  const autenticarOriginal = usuarios.autenticar;
  const estado = {
    avaliacao: { id: 12, usuario_id: 7, estabelecimento_id: 1, nota: 4, comentario: 'Original', data: '2026-12-07' },
    falhar: false, escritas: 0,
  };
  usuarios.autenticar = async email => ({
    id: email === 'marina@exemplo.com' ? 7 : email === 'admin@exemplo.com' ? 1 : 8,
    nome: 'Teste', perfil: email === 'admin@exemplo.com' ? 'admin' : 'usuario',
  });
  db.consultar = async (sql, params) => {
    if (estado.falhar) throw new Error('segredo interno do banco');
    const a = estado.avaliacao;
    if (sql.startsWith('UPDATE avaliacoes')) {
      assert.match(sql, /WHERE id = \$3 AND usuario_id = \$4/);
      if (!a || a.id !== params[2] || a.usuario_id !== params[3]) return { rows: [] };
      a.nota = params[0]; a.comentario = params[1]; estado.escritas++;
      const { usuario_id, ...publica } = a;
      return { rows: [publica] };
    }
    if (sql.startsWith('DELETE FROM avaliacoes')) {
      assert.match(sql, /WHERE id = \$1 AND usuario_id = \$2/);
      if (!a || a.id !== params[0] || a.usuario_id !== params[1]) return { rows: [] };
      estado.avaliacao = null; estado.escritas++;
      return { rows: [{ id: a.id }] };
    }
    if (sql.startsWith('SELECT id FROM avaliacoes')) {
      return { rows: a && a.id === params[0] ? [{ id: a.id }] : [] };
    }
    if (sql.includes('FROM estabelecimentos e')) {
      return { rows: [{ id: 1, nome: 'Casa do Cuxá', media: '4.0', total_avaliacoes: '1' }] };
    }
    if (sql.includes('FROM avaliacoes a')) {
      assert.match(sql, /COALESCE\(a.usuario_id = \$2::integer, false\) AS pode_editar/);
      assert.equal(params[0], 1);
      const { usuario_id, ...publica } = a;
      return { rows: [{ ...publica, autor: 'Marina', pode_editar: params[1] === usuario_id }] };
    }
    throw new Error('Consulta inesperada no teste');
  };
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise(resolve => servidor.once('listening', resolve));
  t.after(async () => {
    db.consultar = consultarOriginal; usuarios.autenticar = autenticarOriginal;
    await new Promise(resolve => servidor.close(resolve));
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (rota, { method = 'GET', corpo, cookie } = {}) => fetch(base + rota, {
    method, headers: { ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const entrar = async email => {
    const resposta = await pedir('/api/auth/login', { method: 'POST', corpo: { email, senha: 'sol12345' } });
    assert.equal(resposta.status, 200);
    return resposta.headers.get('set-cookie').split(';')[0];
  };
  return { estado, pedir, entrar };
}

test('RF10 PUT: somente o dono altera; autor e estabelecimento enviados são ignorados', async t => {
  const { estado, pedir, entrar } = await iniciar(t);
  const corpo = { nota: 5, comentario: '  Melhorou  ', usuario_id: 8, estabelecimento_id: 999 };
  assert.equal((await pedir('/api/avaliacoes/12', { method: 'PUT', corpo })).status, 401);
  for (const email of ['outro@exemplo.com', 'admin@exemplo.com']) {
    const cookie = await entrar(email);
    const resposta = await pedir('/api/avaliacoes/12', { method: 'PUT', corpo, cookie });
    assert.equal(resposta.status, 403);
    assert.deepEqual(await resposta.json(), { erro: 'Acesso negado' });
    assert.equal(estado.escritas, 0);
  }
  const cookie = await entrar('marina@exemplo.com');
  const resposta = await pedir('/api/avaliacoes/12', { method: 'PUT', corpo, cookie });
  assert.equal(resposta.status, 200);
  const dados = await resposta.json();
  assert.equal(dados.nota, 5); assert.equal(dados.comentario, 'Melhorou');
  assert.equal(dados.usuario_id, undefined);
  assert.equal(estado.avaliacao.usuario_id, 7);
  assert.equal(estado.avaliacao.estabelecimento_id, 1);
  assert.equal(estado.avaliacao.data, '2026-12-07');
});

test('RF10 PUT: valida dados, IDs e falha interna sem alterar avaliação', async t => {
  const { estado, pedir, entrar } = await iniciar(t);
  const cookie = await entrar('marina@exemplo.com');
  for (const nota of [0, 6, 4.5, '', true, [5], {}, null]) {
    const resposta = await pedir('/api/avaliacoes/12', { method: 'PUT', cookie, corpo: { nota, comentario: 'Bom' } });
    assert.equal(resposta.status, 400);
    assert.equal((await resposta.json()).campos.nota, 'Escolha uma nota de 1 a 5');
  }
  for (const comentario of ['', '   ', null, {}, 123]) {
    const resposta = await pedir('/api/avaliacoes/12', { method: 'PUT', cookie, corpo: { nota: 5, comentario } });
    assert.equal(resposta.status, 400);
    assert.equal((await resposta.json()).campos.comentario, 'Escreva um comentário');
  }
  assert.equal((await pedir('/api/avaliacoes/12', { method: 'PUT', cookie })).status, 400);
  for (const id of ['0', '-1', 'abc', '1.5', '9999999999', '999']) {
    assert.equal((await pedir(`/api/avaliacoes/${id}`, { method: 'PUT', cookie, corpo: { nota: 5, comentario: 'Bom' } })).status, 404);
  }
  assert.equal(estado.escritas, 0);
  estado.falhar = true;
  const resposta = await pedir('/api/avaliacoes/12', { method: 'PUT', cookie, corpo: { nota: '5', comentario: 'Bom' } });
  assert.equal(resposta.status, 500);
  assert.deepEqual(await resposta.json(), { erro: 'Erro interno do servidor' });
});

test('RF10 DELETE: só o dono exclui, sem exceção para admin; repetir retorna 404', async t => {
  const { estado, pedir, entrar } = await iniciar(t);
  assert.equal((await pedir('/api/avaliacoes/12', { method: 'DELETE' })).status, 401);
  for (const email of ['outro@exemplo.com', 'admin@exemplo.com']) {
    const cookie = await entrar(email);
    const resposta = await pedir('/api/avaliacoes/12', { method: 'DELETE', cookie, corpo: { usuario_id: 7 } });
    assert.equal(resposta.status, 403);
    assert.deepEqual(await resposta.json(), { erro: 'Acesso negado' });
    assert.equal(estado.escritas, 0);
  }
  const cookie = await entrar('marina@exemplo.com');
  for (const id of ['abc', '0', '-1', '1.5', '999']) {
    assert.equal((await pedir(`/api/avaliacoes/${id}`, { method: 'DELETE', cookie })).status, 404);
  }
  estado.falhar = true;
  let resposta = await pedir('/api/avaliacoes/12', { method: 'DELETE', cookie });
  assert.equal(resposta.status, 500);
  assert.deepEqual(await resposta.json(), { erro: 'Erro interno do servidor' });
  assert.equal(estado.escritas, 0);
  estado.falhar = false;
  resposta = await pedir('/api/avaliacoes/12', { method: 'DELETE', cookie });
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { status: 'ok' });
  assert.equal(estado.avaliacao, null);
  assert.equal((await pedir('/api/avaliacoes/12', { method: 'DELETE', cookie })).status, 404);
});

test('RF10 detalhes: permissão acompanha a sessão e nunca o nome ou parâmetro do cliente', async t => {
  const { pedir, entrar } = await iniciar(t);
  for (const [email, permitido] of [[null, false], ['marina@exemplo.com', true], ['outro@exemplo.com', false], ['admin@exemplo.com', false]]) {
    const cookie = email ? await entrar(email) : undefined;
    const resposta = await pedir('/api/estabelecimentos/1?usuario_id=7', { cookie });
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('cache-control'), 'no-store');
    const avaliacao = (await resposta.json()).avaliacoes[0];
    assert.equal(avaliacao.pode_editar, permitido);
    assert.equal(avaliacao.autor, 'Marina');
    assert.equal(avaliacao.usuario_id, undefined);
    assert.equal(avaliacao.email, undefined);
  }
});

const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.SESSION_SECRET = 'chave-exclusiva-dos-testes-automatizados';
process.env.NODE_ENV = 'test';

const db = require('../src/db');
const usuarios = require('../src/models/usuarios');
const app = require('../src/server');

test('RF07: exige sessao, valida nota/comentario, trata duplicidade e salva com usuario da sessao', async (t) => {
  const autenticarOriginal = usuarios.autenticar;
  const consultarOriginal = db.consultar;

  const usuario = { id: 7, nome: 'Marina Costa', perfil: 'usuario' };
  usuarios.autenticar = async (email, senha) =>
    email === 'marina@exemplo.com' && senha === 'sol12345' ? usuario : null;

  let estabelecimentoExiste = true;
  let duplicada = false;
  let parametrosInsercao = null;

  db.consultar = async (sql, parametros) => {
    if (sql.includes('SELECT id FROM estabelecimentos')) {
      return { rows: estabelecimentoExiste ? [{ id: parametros[0] }] : [] };
    }
    if (sql.includes('INSERT INTO avaliacoes')) {
      if (duplicada) {
        const erro = new Error('duplicate key value');
        erro.code = '23505';
        throw erro;
      }
      parametrosInsercao = parametros;
      return {
        rows: [
          {
            id: 12,
            usuario_id: parametros[0],
            estabelecimento_id: parametros[1],
            nota: parametros[2],
            comentario: parametros[3],
            data: '2026-11-29T21:00:00.000Z',
          },
        ],
      };
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  };

  const servidor = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  t.after(async () => {
    usuarios.autenticar = autenticarOriginal;
    db.consultar = consultarOriginal;
    await new Promise((resolve) => servidor.close(resolve));
  });

  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (rota, { corpo, cookie, method = 'GET' } = {}) =>
    fetch(base + rota, {
      method,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });

  // Sem login -> 401
  let resp = await pedir('/api/estabelecimentos/1/avaliacoes', {
    method: 'POST',
    corpo: { nota: 4, comentario: 'Ótima torta de camarão' },
  });
  assert.equal(resp.status, 401);

  // Login real pelo endpoint do RF06
  resp = await pedir('/api/auth/login', {
    method: 'POST',
    corpo: { email: 'marina@exemplo.com', senha: 'sol12345' },
  });
  assert.equal(resp.status, 200);
  const cookie = resp.headers.get('set-cookie').split(';')[0];

  // Id inválido -> 404
  resp = await pedir('/api/estabelecimentos/abc/avaliacoes', {
    method: 'POST',
    cookie,
    corpo: { nota: 4, comentario: 'Bom' },
  });
  assert.equal(resp.status, 404);

  // Nota inválida -> 400
  for (const notaRuim of [0, 6, 4.5, '']) {
    resp = await pedir('/api/estabelecimentos/1/avaliacoes', {
      method: 'POST',
      cookie,
      corpo: { nota: notaRuim, comentario: 'Bom' },
    });
    assert.equal(resp.status, 400);
    assert.deepEqual(await resp.json(), { erro: 'Escolha uma nota de 1 a 5' });
  }

  // Comentário vazio -> 400
  resp = await pedir('/api/estabelecimentos/1/avaliacoes', {
    method: 'POST',
    cookie,
    corpo: { nota: 4, comentario: '   ' },
  });
  assert.equal(resp.status, 400);
  assert.deepEqual(await resp.json(), { erro: 'Escreva um comentário' });

  // Estabelecimento inexistente -> 404
  estabelecimentoExiste = false;
  resp = await pedir('/api/estabelecimentos/999/avaliacoes', {
    method: 'POST',
    cookie,
    corpo: { nota: 4, comentario: 'Bom' },
  });
  assert.equal(resp.status, 404);
  estabelecimentoExiste = true;

  // Sucesso -> 201 (usa sempre o id da sessão, ignorando usuario_id enviado no corpo)
  resp = await pedir('/api/estabelecimentos/1/avaliacoes', {
    method: 'POST',
    cookie,
    corpo: { usuario_id: 999, nota: 4, comentario: '  Ótima torta de camarão  ' },
  });
  assert.equal(resp.status, 201);
  assert.deepEqual(parametrosInsercao, [7, 1, 4, 'Ótima torta de camarão']);
  const criada = await resp.json();
  assert.equal(criada.usuario_id, 7);
  assert.equal(criada.nota, 4);

  // Avaliação duplicada -> 409
  duplicada = true;
  resp = await pedir('/api/estabelecimentos/1/avaliacoes', {
    method: 'POST',
    cookie,
    corpo: { nota: 5, comentario: 'Tentando de novo' },
  });
  assert.equal(resp.status, 409);
  assert.deepEqual(await resp.json(), { erro: 'Você já avaliou este estabelecimento.' });
});

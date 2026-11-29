const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.SESSION_SECRET = 'chave-exclusiva-dos-testes-automatizados';
process.env.NODE_ENV = 'test';
const usuarios = require('../src/models/usuarios');
const app = require('../src/server');

test('RF06: login, cookie, sessão renovada, validações e logout por HTTP', async t => {
  const usuario = { id: 7, nome: 'Marina Costa', perfil: 'usuario' };
  usuarios.autenticar = async (email, senha) =>
    email === 'marina@exemplo.com' && senha === 'sol12345' ? usuario : null;
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise(resolve => servidor.once('listening', resolve));
  t.after(() => new Promise(resolve => servidor.close(resolve)));
  const url = `http://127.0.0.1:${servidor.address().port}/api/auth`;
  const pedir = (rota, { corpo, cookie, method = 'GET' } = {}) => fetch(url + rota, {
    method, headers: { ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}) }, body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  let resposta = await pedir('/sessao');
  assert.deepEqual(await resposta.json(), { usuario: null });
  assert.equal(resposta.headers.get('set-cookie'), null);
  for (const corpo of [undefined, {}, { email: [], senha: {} }, { email: 'marina@exemplo.com', senha: 'errada' }]) {
    resposta = await pedir('/login', { method: 'POST', corpo });
    assert.equal(resposta.status, 401);
    assert.deepEqual(await resposta.json(), { erro: 'E-mail ou senha incorretos' });
  }
  const credenciais = { email: ' marina@exemplo.com ', senha: 'sol12345' };
  resposta = await pedir('/login', { method: 'POST', corpo: credenciais });
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { usuario });
  let setCookie = resposta.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const expira = Date.parse(setCookie.match(/Expires=([^;]+)/i)[1]);
  assert.ok(Math.abs(expira - Date.now() - 7200000) < 5000);
  const primeiroCookie = setCookie.split(';')[0];
  resposta = await pedir('/sessao', { cookie: primeiroCookie });
  assert.deepEqual(await resposta.json(), { usuario });
  assert.equal(resposta.headers.get('cache-control'), 'no-store');
  assert.ok(resposta.headers.get('set-cookie'), 'Sessão ativa renova o cookie');
  resposta = await pedir('/login', { method: 'POST', corpo: credenciais, cookie: primeiroCookie });
  const cookie = resposta.headers.get('set-cookie').split(';')[0];
  assert.notEqual(cookie, primeiroCookie, 'Login troca o identificador da sessão');
  assert.deepEqual(await (await pedir('/sessao', { cookie: primeiroCookie })).json(), { usuario: null });
  resposta = await pedir('/logout', { method: 'POST', cookie });
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  assert.deepEqual(await (await pedir('/sessao', { cookie })).json(), { usuario: null });
  usuarios.autenticar = async () => { throw new Error('detalhes privados do banco'); };
  resposta = await pedir('/login', { method: 'POST', corpo: credenciais });
  assert.equal(resposta.status, 500);
  assert.deepEqual(await resposta.json(), { erro: 'Erro ao realizar login' });
});

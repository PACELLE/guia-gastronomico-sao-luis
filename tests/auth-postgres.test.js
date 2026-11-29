// Opt-in: RUN_POSTGRES_TESTS=1 node --test tests/auth-postgres.test.js
// Requer o schema do projeto no banco LOCAL guia_rf06_test. Não recria tabelas.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

test('RF06 integrado com PostgreSQL real', { skip: process.env.RUN_POSTGRES_TESTS !== '1' }, async t => {
  require('dotenv').config();
  const urlBanco = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(urlBanco.hostname));
  assert.equal(urlBanco.pathname, '/guia_rf06_test', 'Execute somente no banco isolado de testes');
  process.env.NODE_ENV = 'test';
  const bcrypt = require('bcrypt');
  const { pool } = require('../src/db');
  const { criarAdmin } = require('../db/criar-admin');
  const app = require('../src/server');
  const email = `rf06-${randomUUID()}@exemplo.com`;
  const adminEmail = `admin-${randomUUID()}@exemplo.com`;
  const senha = 'SenhaTeste123!';
  const hash = await bcrypt.hash(senha, 10);
  const criado = await pool.query(
    'INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, $2, $3) RETURNING id',
    ['Marina Teste', email, hash]
  );
  const usuario = { id: criado.rows[0].id, nome: 'Marina Teste', perfil: 'usuario' };
  const servidor = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => servidor.close(resolve));
    await pool.query('DELETE FROM usuarios WHERE email IN ($1, $2)', [email, adminEmail]);
    await pool.end();
  });
  await new Promise(resolve => servidor.once('listening', resolve));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = (rota, { corpo, cookie, method = 'GET' } = {}) => fetch(base + rota, {
    method, headers: { ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}) }, body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  const login = (body = { email, senha }, cookie) => pedir('/api/auth/login', { method: 'POST', corpo: body, cookie });
  let cookie;

  await t.test('credenciais reais, caixa do email, bcrypt e sessão sem dados sensíveis', async () => {
    const resposta = await login({ email: ` ${email.toUpperCase()} `, senha });
    assert.equal(resposta.status, 200);
    assert.deepEqual(await resposta.json(), { usuario });
    assert.match(resposta.headers.get('set-cookie'), /HttpOnly/);
    assert.match(resposta.headers.get('set-cookie'), /SameSite=Lax/);
    cookie = resposta.headers.get('set-cookie').split(';')[0];
    assert.deepEqual(await (await pedir('/api/auth/sessao', { cookie })).json(), { usuario });
    const salvo = (await pool.query('SELECT senha_hash FROM usuarios WHERE id = $1', [usuario.id])).rows[0];
    assert.equal(bcrypt.getRounds(salvo.senha_hash), 10);
    assert.notEqual(salvo.senha_hash, senha);
  });
  await t.test('senha incorreta, usuário inexistente, seed sem hash e tentativa SQL não autenticam', async () => {
    for (const corpo of [{ email, senha: 'errada' }, { email: 'nao-existe@exemplo.com', senha },
      { email: 'carlos@exemplo.com', senha }, { email: "' OR 1=1 --", senha }, { email: [], senha: {} }]) {
      const resposta = await login(corpo);
      assert.equal(resposta.status, 401);
      assert.deepEqual(await resposta.json(), { erro: 'E-mail ou senha incorretos' });
      assert.equal(resposta.headers.get('set-cookie'), null);
    }
  });
  await t.test('novo login invalida o ID anterior; cookies adulterados não autenticam', async () => {
    const antigo = cookie;
    const resposta = await login({ email, senha }, cookie);
    cookie = resposta.headers.get('set-cookie').split(';')[0];
    assert.notEqual(cookie, antigo);
    assert.deepEqual(await (await pedir('/api/auth/sessao', { cookie: antigo })).json(), { usuario: null });
    assert.deepEqual(await (await pedir('/api/auth/sessao', { cookie: cookie + 'adulterado' })).json(), { usuario: null });
  });
  await t.test('sessão expira no servidor após duas horas sem uso (relógio simulado)', async () => {
    const agora = Date.now;
    try {
      Date.now = () => agora() + 7200001;
      assert.deepEqual(await (await pedir('/api/auth/sessao', { cookie })).json(), { usuario: null });
    } finally { Date.now = agora; }
  });
  await t.test('logout destrói a sessão real e limpa o cookie', async () => {
    const respostaLogin = await login();
    cookie = respostaLogin.headers.get('set-cookie').split(';')[0];
    const resposta = await pedir('/api/auth/logout', { method: 'POST', cookie });
    assert.equal(resposta.status, 200);
    assert.match(resposta.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
    assert.deepEqual(await (await pedir('/api/auth/sessao', { cookie })).json(), { usuario: null });
  });
  await t.test('script admin cria hash válido e não altera conta existente', async () => {
    process.env.ADMIN_EMAIL = adminEmail;
    process.env.ADMIN_SENHA = senha;
    process.env.ADMIN_NOME = 'Admin Teste';
    await criarAdmin();
    const antes = (await pool.query('SELECT id, perfil, senha_hash FROM usuarios WHERE email = $1', [adminEmail])).rows[0];
    assert.equal(antes.perfil, 'admin');
    assert.ok(await bcrypt.compare(senha, antes.senha_hash));
    process.env.ADMIN_SENHA = 'OutraSenha456!';
    await assert.rejects(criarAdmin(), /E-mail já cadastrado/);
    const depois = (await pool.query('SELECT id, perfil, senha_hash FROM usuarios WHERE email = $1', [adminEmail])).rows[0];
    assert.deepEqual(depois, antes);
    const resposta = await login({ email: adminEmail, senha });
    assert.equal(resposta.status, 200);
    assert.equal((await resposta.json()).usuario.perfil, 'admin');
  });
  await t.test('regressão da S2: listagem, busca e detalhes com dados reais', async () => {
    let resposta = await pedir('/api/estabelecimentos');
    assert.equal(resposta.status, 200);
    assert.equal((await resposta.json()).length, 3);
    resposta = await pedir('/api/estabelecimentos?busca=cux%C3%A1');
    const lista = await resposta.json();
    assert.equal(lista.length, 1);
    assert.equal(lista[0].nome, 'Casa do Cuxá');
    assert.equal(lista[0].media, 4.7);
    resposta = await pedir(`/api/estabelecimentos/${lista[0].id}`);
    assert.equal(resposta.status, 200);
    assert.equal((await resposta.json()).nome, 'Casa do Cuxá');
    assert.equal((await pedir('/api/estabelecimentos/999')).status, 404);
    assert.deepEqual(await (await pedir('/api/estabelecimentos?busca=xyz')).json(), []);
  });
});

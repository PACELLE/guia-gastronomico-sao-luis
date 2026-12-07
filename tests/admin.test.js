// RF08 e RF09: gerenciamento de estabelecimentos e categorias, só pelo administrador.
// O banco é simulado (db.consultar trocado por uma função de teste).
const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.SESSION_SECRET = 'chave-exclusiva-dos-testes-automatizados';
process.env.NODE_ENV = 'test';

const db = require('../src/db');
const usuarios = require('../src/models/usuarios');
const app = require('../src/server');

const CONTAS = {
  'admin@exemplo.com': { id: 1, nome: 'Rafael Admin', perfil: 'admin' },
  'marina@exemplo.com': { id: 7, nome: 'Marina Costa', perfil: 'usuario' },
};

async function iniciar(t, responderConsulta) {
  const autenticarOriginal = usuarios.autenticar;
  const consultarOriginal = db.consultar;
  usuarios.autenticar = async (email, senha) => (senha === 'sol12345' ? CONTAS[email] || null : null);
  const consultas = [];
  db.consultar = async (sql, parametros = []) => {
    consultas.push({ sql, parametros });
    return responderConsulta(sql, parametros);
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

  async function entrar(email) {
    const resp = await pedir('/api/auth/login', { method: 'POST', corpo: { email, senha: 'sol12345' } });
    assert.equal(resp.status, 200);
    return resp.headers.get('set-cookie').split(';')[0];
  }

  return { pedir, entrar, consultas };
}

const SABOR_DA_ILHA = {
  nome: 'Sabor da Ilha',
  categoria_id: 1,
  endereco: 'Rua do Giz, 100',
  horario: '11h às 22h',
  faixa_preco: '$$',
  descricao: 'Comida típica maranhense',
};

test('RF08: visitante recebe 401 e usuário comum recebe 403 "Acesso negado"', async (t) => {
  const { pedir, entrar, consultas } = await iniciar(t, () => {
    throw new Error('O banco não deveria ser consultado');
  });
  const marina = await entrar('marina@exemplo.com');

  for (const [method, rota] of [
    ['POST', '/api/estabelecimentos'],
    ['PUT', '/api/estabelecimentos/1'],
    ['DELETE', '/api/estabelecimentos/1'],
    ['POST', '/api/categorias'],
    ['PUT', '/api/categorias/1'],
    ['DELETE', '/api/categorias/1'],
  ]) {
    let resp = await pedir(rota, { method, corpo: SABOR_DA_ILHA });
    assert.equal(resp.status, 401, `${method} ${rota} sem login`);
    assert.equal((await resp.json()).erro, 'Acesso negado');

    resp = await pedir(rota, { method, corpo: SABOR_DA_ILHA, cookie: marina });
    assert.equal(resp.status, 403, `${method} ${rota} usuário comum`);
    assert.equal((await resp.json()).erro, 'Acesso negado');
  }
  assert.equal(consultas.length, 0);
});

test('RF08: administrador cadastra, edita e exclui; campos obrigatórios são conferidos', async (t) => {
  const { pedir, entrar, consultas } = await iniciar(t, (sql, p) => {
    if (sql.includes('INSERT INTO estabelecimentos')) {
      if (p[1] === 99) {
        const erro = new Error('violates foreign key');
        erro.code = '23503';
        throw erro;
      }
      return { rows: [{ id: 4, nome: p[0], categoria_id: p[1], endereco: p[2], horario: p[3], faixa_preco: p[4], descricao: p[5] }] };
    }
    if (sql.includes('UPDATE estabelecimentos')) {
      return { rows: p[6] === 4 ? [{ id: 4, horario: p[3] }] : [] };
    }
    if (sql.includes('DELETE FROM estabelecimentos')) {
      return { rows: p[0] === 4 ? [{ id: 4 }] : [] };
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  });
  const admin = await entrar('admin@exemplo.com');

  // Sem endereço: "Informe o endereço" e nada é salvo.
  let resp = await pedir('/api/estabelecimentos', {
    method: 'POST', cookie: admin, corpo: { ...SABOR_DA_ILHA, endereco: '   ' },
  });
  assert.equal(resp.status, 400);
  let dados = await resp.json();
  assert.equal(dados.erro, 'Informe o endereço');
  assert.deepEqual(dados.erros, { endereco: 'Informe o endereço' });

  // Vários campos vazios: uma mensagem por campo.
  resp = await pedir('/api/estabelecimentos', { method: 'POST', cookie: admin, corpo: {} });
  dados = await resp.json();
  assert.deepEqual(Object.keys(dados.erros).sort(), ['categoria_id', 'endereco', 'faixa_preco', 'horario', 'nome']);

  resp = await pedir('/api/estabelecimentos', {
    method: 'POST', cookie: admin, corpo: { ...SABOR_DA_ILHA, faixa_preco: '$$$$' },
  });
  assert.equal(resp.status, 400);
  assert.equal(consultas.length, 0);

  // Categoria que não existe no banco.
  resp = await pedir('/api/estabelecimentos', {
    method: 'POST', cookie: admin, corpo: { ...SABOR_DA_ILHA, categoria_id: 99 },
  });
  assert.equal(resp.status, 400);
  assert.equal((await resp.json()).erro, 'Categoria não encontrada');

  // Cadastro válido.
  resp = await pedir('/api/estabelecimentos', { method: 'POST', cookie: admin, corpo: SABOR_DA_ILHA });
  assert.equal(resp.status, 201);
  dados = await resp.json();
  assert.equal(dados.nome, 'Sabor da Ilha');
  assert.equal(dados.faixa_preco, '$$');

  // Edição do horário.
  resp = await pedir('/api/estabelecimentos/4', {
    method: 'PUT', cookie: admin, corpo: { ...SABOR_DA_ILHA, horario: '11h às 23h' },
  });
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).horario, '11h às 23h');

  resp = await pedir('/api/estabelecimentos/999', { method: 'PUT', cookie: admin, corpo: SABOR_DA_ILHA });
  assert.equal(resp.status, 404);
  resp = await pedir('/api/estabelecimentos/abc', { method: 'PUT', cookie: admin, corpo: SABOR_DA_ILHA });
  assert.equal(resp.status, 404);

  // Exclusão.
  resp = await pedir('/api/estabelecimentos/4', { method: 'DELETE', cookie: admin });
  assert.equal(resp.status, 200);
  resp = await pedir('/api/estabelecimentos/999', { method: 'DELETE', cookie: admin });
  assert.equal(resp.status, 404);
});

test('RF09: lista pública, administrador cria, edita e não exclui categoria em uso', async (t) => {
  const categorias = [
    { id: 1, nome: 'Comida Típica', total_estabelecimentos: 2 },
    { id: 2, nome: 'Frutos do Mar', total_estabelecimentos: 1 },
  ];
  const { pedir, entrar } = await iniciar(t, (sql, p) => {
    if (sql.includes('FROM categorias c') && sql.includes('LEFT JOIN')) {
      return { rows: categorias };
    }
    if (sql.includes('LOWER(nome) = LOWER($1)')) {
      return { rows: categorias.filter((c) => c.nome.toLowerCase() === p[0].toLowerCase() && c.id !== p[1]) };
    }
    if (sql.includes('INSERT INTO categorias')) {
      const nova = { id: 3, nome: p[0], total_estabelecimentos: 0 };
      categorias.push(nova);
      return { rows: [{ id: nova.id, nome: nova.nome }] };
    }
    if (sql.includes('UPDATE categorias')) {
      const c = categorias.find((x) => x.id === p[1]);
      if (!c) return { rows: [] };
      c.nome = p[0];
      return { rows: [{ id: c.id, nome: c.nome }] };
    }
    if (sql.includes('DELETE FROM categorias')) {
      const i = categorias.findIndex((x) => x.id === p[0] && x.total_estabelecimentos === 0);
      if (i === -1) return { rows: [] };
      categorias.splice(i, 1);
      return { rows: [{ id: p[0] }] };
    }
    if (sql.includes('SELECT id FROM categorias WHERE id = $1')) {
      return { rows: categorias.filter((c) => c.id === p[0]) };
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  });

  // Qualquer visitante lista (o filtro da página inicial usa esta rota).
  let resp = await pedir('/api/categorias');
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).length, 2);

  const admin = await entrar('admin@exemplo.com');

  resp = await pedir('/api/categorias', { method: 'POST', cookie: admin, corpo: { nome: '  ' } });
  assert.equal(resp.status, 400);
  assert.equal((await resp.json()).erro, 'Informe o nome da categoria');

  resp = await pedir('/api/categorias', { method: 'POST', cookie: admin, corpo: { nome: 'Lanches' } });
  assert.equal(resp.status, 201);
  assert.deepEqual(await resp.json(), { id: 3, nome: 'Lanches' });

  resp = await pedir('/api/categorias');
  assert.ok((await resp.json()).some((c) => c.nome === 'Lanches'));

  // Mesmo nome, com outra caixa: já cadastrada.
  resp = await pedir('/api/categorias', { method: 'POST', cookie: admin, corpo: { nome: 'lanches' } });
  assert.equal(resp.status, 409);
  assert.equal((await resp.json()).erro, 'Categoria já cadastrada');

  resp = await pedir('/api/categorias/3', { method: 'PUT', cookie: admin, corpo: { nome: 'Lanches e Salgados' } });
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).nome, 'Lanches e Salgados');

  resp = await pedir('/api/categorias/3', { method: 'PUT', cookie: admin, corpo: { nome: 'Frutos do Mar' } });
  assert.equal(resp.status, 409);

  resp = await pedir('/api/categorias/999', { method: 'PUT', cookie: admin, corpo: { nome: 'Doces' } });
  assert.equal(resp.status, 404);

  // Categoria com estabelecimentos: "Categoria em uso" e nada é excluído.
  resp = await pedir('/api/categorias/1', { method: 'DELETE', cookie: admin });
  assert.equal(resp.status, 409);
  assert.equal((await resp.json()).erro, 'Categoria em uso');
  assert.ok(categorias.some((c) => c.id === 1));

  resp = await pedir('/api/categorias/3', { method: 'DELETE', cookie: admin });
  assert.equal(resp.status, 200);
  assert.ok(!categorias.some((c) => c.id === 3));

  resp = await pedir('/api/categorias/999', { method: 'DELETE', cookie: admin });
  assert.equal(resp.status, 404);
});

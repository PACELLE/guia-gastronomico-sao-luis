const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const db = require('../src/db');
let linhas = [];
let consulta;
db.consultar = async (sql, parametros) => {
  consulta = { sql, parametros };
  return { rows: linhas };
};
const { autenticar } = require('../src/models/usuarios');

test('RF06: bcrypt real, consulta parametrizada e resposta sem dados sensíveis', async () => {
  linhas = [{ id: 1, nome: 'Marina Costa', email: 'marina@exemplo.com', perfil: 'usuario',
    senha_hash: await bcrypt.hash('sol12345', 10) }];
  assert.deepEqual(await autenticar('MARINA@exemplo.com', 'sol12345'),
    { id: 1, nome: 'Marina Costa', perfil: 'usuario' });
  assert.match(consulta.sql, /LOWER\(email\) = LOWER\(\$1\)/);
  assert.deepEqual(consulta.parametros, ['MARINA@exemplo.com']);
  assert.equal(await autenticar('marina@exemplo.com', 'errada'), null);
  linhas[0].senha_hash = 'SEM-LOGIN-marcador-de-exemplo';
  assert.equal(await autenticar('marina@exemplo.com', 'sol12345'), null);
  linhas = [];
  assert.equal(await autenticar("' OR 1=1 --", 'sol12345'), null);
  assert.deepEqual(consulta.parametros, ["' OR 1=1 --"]);
});

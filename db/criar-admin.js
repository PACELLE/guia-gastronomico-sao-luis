// Cria uma conta de teste com hash bcrypt, sem alterar contas existentes.
require('dotenv').config();
const bcrypt = require('bcrypt');
const { consultar, pool } = require('../src/db');

async function criarAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA || '';
  const nome = (process.env.ADMIN_NOME || 'Administrador').trim();
  if (!process.env.DATABASE_URL || !email.includes('@') || senha.length < 6 || !nome) {
    throw new Error('Configure DATABASE_URL, ADMIN_EMAIL e ADMIN_SENHA (mínimo 6 caracteres) no .env.');
  }
  const existente = await consultar('SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1)', [email]);
  if (existente.rows.length) {
    throw new Error('E-mail já cadastrado. Nenhuma conta foi alterada.');
  }
  await consultar(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES ($1, $2, $3, 'admin')`,
    [nome, email, await bcrypt.hash(senha, 10)]
  );
  console.log('Administrador criado. A senha não será exibida.');
}

if (require.main === module) {
  criarAdmin().catch(() => {
    console.error('Não foi possível criar o administrador. Confira a conexão, as variáveis ADMIN_* e se o e-mail já existe. Nenhuma conta existente é alterada.');
    process.exitCode = 1;
  }).finally(() => pool.end());
}

module.exports = { criarAdmin };

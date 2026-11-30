// Consultas ao banco sobre usuários e autenticação (o "Model" do MVC).
// Todas usam parâmetros ($1, $2...): nunca montam SQL com texto digitado (RNF02).
const bcrypt = require('bcrypt');
const { consultar } = require('../db');

// RNF02: a senha é guardada só como hash bcrypt, com custo 10 ou maior.
const CUSTO_BCRYPT = 10;

// Código de erro do PostgreSQL para violação de UNIQUE (e-mail repetido).
const ERRO_UNICO = '23505';

// Busca um usuário pelo e-mail (sem diferenciar maiúsculas/minúsculas).
async function buscarPorEmail(email) {
  const resultado = await consultar(
    `SELECT id, nome, email, senha_hash, perfil
       FROM usuarios
      WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return resultado.rows[0] || null;
}

// RF06: verifica as credenciais do login.
// Retorna os dados públicos do usuário ou null se e-mail/senha não conferirem.
async function autenticar(email, senha) {
  const usuario = await buscarPorEmail(email);
  if (!usuario) {
    return null;
  }

  // Ignora usuários marcadores do seed ('SEM-LOGIN-marcador-de-exemplo').
  if (!usuario.senha_hash || !usuario.senha_hash.startsWith('$2')) {
    return null;
  }

  const senhaConfere = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaConfere) {
    return null;
  }

  return {
    id: usuario.id,
    nome: usuario.nome,
    perfil: usuario.perfil,
  };
}

// RF05: cria um usuário comum. A senha chega em texto puro e sai daqui só como hash.
// Devolve { id, nome, email, perfil }; nunca devolve a senha nem o hash.
// Se o e-mail já existe, lança um erro com codigo = 'EMAIL_REPETIDO'.
async function criar({ nome, email, senha }) {
  const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);
  try {
    // O perfil é sempre 'usuario': ninguém vira administrador pelo cadastro (regra 4).
    const resultado = await consultar(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil)
       VALUES ($1, $2, $3, 'usuario')
       RETURNING id, nome, email, perfil`,
      [nome, email, senhaHash]
    );
    return resultado.rows[0];
  } catch (erro) {
    // A restrição UNIQUE do banco é a garantia final, mesmo com dois cadastros ao mesmo tempo.
    if (erro.code === ERRO_UNICO) {
      const repetido = new Error('E-mail já cadastrado');
      repetido.codigo = 'EMAIL_REPETIDO';
      throw repetido;
    }
    throw erro;
  }
}

module.exports = { buscarPorEmail, autenticar, criar };

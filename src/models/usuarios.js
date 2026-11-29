// Consultas ao banco sobre usuários e autenticação (Model do MVC).
// Usa parâmetros ($1, $2...) em todas as consultas (RNF02).
const bcrypt = require('bcrypt');
const { consultar } = require('../db');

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

// Verifica credenciais do login (RF06).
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

module.exports = { buscarPorEmail, autenticar };

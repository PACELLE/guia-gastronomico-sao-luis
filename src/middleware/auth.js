// Controle de acesso das rotas de gerenciamento (RNF03, RF08, RF09).
// A sessão guarda req.session.usuario = { id, nome, perfil } (veja src/routes/auth.js).

// Sem login responde 401 (o front leva à tela de login); usuário comum responde 403.
function exigirAdmin(req, res, next) {
  const usuario = req.session && req.session.usuario;

  if (!usuario) {
    return res.status(401).json({ erro: 'Acesso negado' });
  }

  if (usuario.perfil !== 'admin') {
    return res.status(403).json({ erro: 'Acesso negado' });
  }

  return next();
}

// Aceita só número inteiro positivo como id na URL.
function idValido(texto) {
  return /^[1-9]\d{0,8}$/.test(texto);
}

module.exports = { exigirAdmin, idValido };

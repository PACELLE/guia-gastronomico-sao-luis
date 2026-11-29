// RF06: o frontend e o RF07 compartilham req.session.usuario = { id, nome, perfil }.
const express = require('express');
const usuarios = require('../models/usuarios');
const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
    if (!email || !senha) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
    }
    const usuario = await usuarios.autenticar(email, senha);
    if (!usuario) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
    }
    // Evita reutilizar a sessão anterior após autenticar (session fixation).
    await new Promise((resolve, reject) => req.session.regenerate(erro => erro ? reject(erro) : resolve()));
    req.session.usuario = { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil };
    await new Promise((resolve, reject) => req.session.save(erro => erro ? reject(erro) : resolve()));
    res.json({ usuario: req.session.usuario });
  } catch (_) {
    res.status(500).json({ erro: 'Erro ao realizar login' });
  }
});

router.get('/sessao', (req, res) => {
  res.json({ usuario: req.session.usuario || null });
});

router.post('/logout', (req, res) => {
  req.session.destroy(erro => {
    if (erro) return res.status(500).json({ erro: 'Erro ao sair da conta' });
    res.clearCookie('connect.sid', {
      path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    });
    res.json({ status: 'ok' });
  });
});

module.exports = router;

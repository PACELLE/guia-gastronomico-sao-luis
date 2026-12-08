// RF10: editar/remover somente a própria avaliação, inclusive quando for admin.
const express = require('express');
const modelo = require('../models/avaliacoes');
const { idValido } = require('../middleware/auth');
const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session?.usuario?.id) {
    return res.status(401).json({ erro: 'Faça login para alterar sua avaliação.' });
  }
  next();
});

function responderErro(res, erro) {
  if (erro.codigo === 'ACESSO_NEGADO') {
    return res.status(403).json({ erro: 'Acesso negado' });
  }
  if (erro.codigo === 'AVALIACAO_NAO_ENCONTRADA') {
    return res.status(404).json({ erro: 'Avaliação não encontrada' });
  }
  return res.status(500).json({ erro: 'Erro interno do servidor' });
}

router.put('/:id', async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Avaliação não encontrada' });
  }
  const valor = req.body?.nota;
  // Aceita número ou string de um único dígito (select do HTML), nunca true/[5].
  const nota = typeof valor === 'number' ? valor : typeof valor === 'string' && /^[1-5]$/.test(valor) ? Number(valor) : NaN;
  const comentario = typeof req.body?.comentario === 'string' ? req.body.comentario.trim() : '';
  const campos = {};
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) campos.nota = 'Escolha uma nota de 1 a 5';
  if (!comentario) campos.comentario = 'Escreva um comentário';
  if (Object.keys(campos).length) {
    return res.status(400).json({ erro: 'Corrija os campos indicados', campos });
  }
  try {
    const atualizada = await modelo.atualizar({
      id: Number(req.params.id), usuarioId: req.session.usuario.id, nota, comentario,
    });
    res.json(atualizada);
  } catch (erro) {
    responderErro(res, erro);
  }
});

router.delete('/:id', async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Avaliação não encontrada' });
  }
  try {
    await modelo.excluir({ id: Number(req.params.id), usuarioId: req.session.usuario.id });
    res.json({ status: 'ok' });
  } catch (erro) {
    responderErro(res, erro);
  }
});

module.exports = router;

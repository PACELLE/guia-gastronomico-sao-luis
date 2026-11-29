// Rotas da API de estabelecimentos (o "Controller" do MVC).
const express = require('express');
const modelo = require('../models/estabelecimentos');
const modeloAvaliacoes = require('../models/avaliacoes');

const router = express.Router();

function textoDaConsulta(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

// GET /api/estabelecimentos?busca=&categoria=  (RF01, RF02)
router.get('/', async (req, res) => {
  try {
    const lista = await modelo.listar({
      busca: textoDaConsulta(req.query.busca),
      categoria: textoDaConsulta(req.query.categoria),
    });
    res.json(lista);
  } catch (erro) {
    console.error('Erro ao listar estabelecimentos:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// GET /api/estabelecimentos/:id  (RF04)
router.get('/:id', async (req, res) => {
  try {
    // Só aceita número inteiro positivo; qualquer outro valor é "não encontrado".
    if (!/^[1-9]\d{0,8}$/.test(req.params.id)) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }
    const estabelecimento = await modelo.buscarPorId(Number(req.params.id));
    if (!estabelecimento) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }
    res.json(estabelecimento);
  } catch (erro) {
    console.error('Erro ao buscar estabelecimento:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// POST /api/estabelecimentos/:id/avaliacoes  (RF07)
router.post('/:id/avaliacoes', async (req, res) => {
  try {
    const usuarioId = req.session?.usuario?.id ?? req.session?.usuarioId;
    if (!usuarioId) {
      return res.status(401).json({ erro: 'Faça login para avaliar um estabelecimento.' });
    }

    if (!/^[1-9]\d{0,8}$/.test(req.params.id)) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }

    const nota = Number(req.body?.nota);
    if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
      return res.status(400).json({ erro: 'Escolha uma nota de 1 a 5' });
    }

    const comentario = textoDaConsulta(req.body?.comentario);
    if (!comentario) {
      return res.status(400).json({ erro: 'Escreva um comentário' });
    }

    const avaliacao = await modeloAvaliacoes.criar({
      usuarioId,
      estabelecimentoId: Number(req.params.id),
      nota,
      comentario,
    });
    res.status(201).json(avaliacao);
  } catch (erro) {
    if (erro.codigo === 'ESTABELECIMENTO_NAO_ENCONTRADO') {
      return res.status(404).json({ erro: erro.message });
    }
    if (erro.codigo === 'AVALIACAO_DUPLICADA') {
      return res.status(409).json({ erro: erro.message });
    }
    console.error('Erro ao criar avaliação:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

module.exports = router;

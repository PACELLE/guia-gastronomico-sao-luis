// Rotas da API de estabelecimentos (o "Controller" do MVC).
const express = require('express');
const modelo = require('../models/estabelecimentos');
const modeloAvaliacoes = require('../models/avaliacoes');
const { exigirAdmin, idValido } = require('../middleware/auth');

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
  // A permissão em cada avaliação depende da sessão: não reutilizar cache entre usuários.
  res.set('Cache-Control', 'no-store');
  try {
    // Só aceita número inteiro positivo; qualquer outro valor é "não encontrado".
    if (!/^[1-9]\d{0,8}$/.test(req.params.id)) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }
    const estabelecimento = await modelo.buscarPorId(Number(req.params.id), req.session?.usuario?.id || null);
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
    const usuarioId = req.session?.usuario?.id;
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

// RF08: confere os campos obrigatórios do PRD (seção 8): nome, endereço, horário,
// faixa de preço e categoria. Devolve { erros } com a mensagem de cada campo
// (para o front mostrar ao lado do campo, RNF04) ou { dados } já limpos.
const FAIXAS = ['$', '$$', '$$$'];

function validarEstabelecimento(corpo = {}) {
  const nome = textoDaConsulta(corpo.nome);
  const endereco = textoDaConsulta(corpo.endereco);
  const horario = textoDaConsulta(corpo.horario);
  const faixaPreco = textoDaConsulta(corpo.faixa_preco);
  const descricao = textoDaConsulta(corpo.descricao);
  const categoriaId = Number(corpo.categoria_id);

  const erros = {};
  if (!nome) erros.nome = 'Informe o nome';
  if (!Number.isInteger(categoriaId) || categoriaId <= 0) erros.categoria_id = 'Escolha uma categoria';
  if (!endereco) erros.endereco = 'Informe o endereço';
  if (!horario) erros.horario = 'Informe o horário';
  if (!FAIXAS.includes(faixaPreco)) erros.faixa_preco = 'Escolha a faixa de preço ($, $$ ou $$$)';

  if (Object.keys(erros).length > 0) {
    return { erros };
  }
  return { dados: { nome, categoriaId, endereco, horario, faixaPreco, descricao } };
}

// Resposta 400 com a primeira mensagem em "erro" (o que o admin.js já mostra)
// e todas em "erros", uma por campo.
function responderErrosDeValidacao(res, erros) {
  const primeiro = Object.values(erros)[0];
  return res.status(400).json({ erro: primeiro, erros });
}

// 23503: a categoria_id não existe na tabela categorias.
function categoriaInexistente(erro) {
  return erro.code === '23503';
}

// POST /api/estabelecimentos  (RF08, só administrador)
router.post('/', exigirAdmin, async (req, res) => {
  const { erros, dados } = validarEstabelecimento(req.body);
  if (erros) {
    return responderErrosDeValidacao(res, erros);
  }
  try {
    const criado = await modelo.criar(dados);
    res.status(201).json(criado);
  } catch (erro) {
    if (categoriaInexistente(erro)) {
      return responderErrosDeValidacao(res, { categoria_id: 'Categoria não encontrada' });
    }
    console.error('Erro ao cadastrar estabelecimento:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// PUT /api/estabelecimentos/:id  (RF08, só administrador)
router.put('/:id', exigirAdmin, async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
  }
  const { erros, dados } = validarEstabelecimento(req.body);
  if (erros) {
    return responderErrosDeValidacao(res, erros);
  }
  try {
    const atualizado = await modelo.atualizar(Number(req.params.id), dados);
    if (!atualizado) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }
    res.json(atualizado);
  } catch (erro) {
    if (categoriaInexistente(erro)) {
      return responderErrosDeValidacao(res, { categoria_id: 'Categoria não encontrada' });
    }
    console.error('Erro ao atualizar estabelecimento:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// DELETE /api/estabelecimentos/:id  (RF08, só administrador)
router.delete('/:id', exigirAdmin, async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
  }
  try {
    const removido = await modelo.excluir(Number(req.params.id));
    if (!removido) {
      return res.status(404).json({ erro: 'Estabelecimento não encontrado' });
    }
    res.json({ status: 'ok' });
  } catch (erro) {
    console.error('Erro ao excluir estabelecimento:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

module.exports = router;

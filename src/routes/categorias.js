// Rotas da API de categorias (RF09). Listar é público (alimenta o filtro da
// página inicial e o formulário do administrador); criar, editar e excluir
// são só do administrador (RNF03).
const express = require('express');
const modelo = require('../models/categorias');
const { exigirAdmin, idValido } = require('../middleware/auth');

const router = express.Router();

const TAMANHO_MAXIMO_NOME = 60;

// Devolve { erro } ou { nome } já sem espaços sobrando.
function validarNome(corpo) {
  const nome = typeof corpo?.nome === 'string' ? corpo.nome.trim().replace(/\s+/g, ' ') : '';
  if (!nome) {
    return { erro: 'Informe o nome da categoria' };
  }
  if (nome.length > TAMANHO_MAXIMO_NOME) {
    return { erro: `O nome pode ter no máximo ${TAMANHO_MAXIMO_NOME} caracteres` };
  }
  return { nome };
}

// GET /api/categorias  (todos)
router.get('/', async (req, res) => {
  try {
    res.json(await modelo.listar());
  } catch (erro) {
    console.error('Erro ao listar categorias:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// POST /api/categorias  (só administrador)
router.post('/', exigirAdmin, async (req, res) => {
  const { erro: erroNome, nome } = validarNome(req.body);
  if (erroNome) {
    return res.status(400).json({ erro: erroNome, erros: { nome: erroNome } });
  }
  try {
    res.status(201).json(await modelo.criar(nome));
  } catch (erro) {
    if (erro.codigo === 'CATEGORIA_DUPLICADA') {
      return res.status(409).json({ erro: erro.message, erros: { nome: erro.message } });
    }
    console.error('Erro ao criar categoria:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// PUT /api/categorias/:id  (só administrador)
router.put('/:id', exigirAdmin, async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Categoria não encontrada' });
  }
  const { erro: erroNome, nome } = validarNome(req.body);
  if (erroNome) {
    return res.status(400).json({ erro: erroNome, erros: { nome: erroNome } });
  }
  try {
    const atualizada = await modelo.atualizar(Number(req.params.id), nome);
    if (!atualizada) {
      return res.status(404).json({ erro: 'Categoria não encontrada' });
    }
    res.json(atualizada);
  } catch (erro) {
    if (erro.codigo === 'CATEGORIA_DUPLICADA') {
      return res.status(409).json({ erro: erro.message, erros: { nome: erro.message } });
    }
    console.error('Erro ao atualizar categoria:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// DELETE /api/categorias/:id  (só administrador)
router.delete('/:id', exigirAdmin, async (req, res) => {
  if (!idValido(req.params.id)) {
    return res.status(404).json({ erro: 'Categoria não encontrada' });
  }
  try {
    const removida = await modelo.excluir(Number(req.params.id));
    if (!removida) {
      return res.status(404).json({ erro: 'Categoria não encontrada' });
    }
    res.json({ status: 'ok' });
  } catch (erro) {
    if (erro.codigo === 'CATEGORIA_EM_USO') {
      return res.status(409).json({ erro: 'Categoria em uso' });
    }
    console.error('Erro ao excluir categoria:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

module.exports = router;

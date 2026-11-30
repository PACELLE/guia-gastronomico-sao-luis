// Rotas da API de usuários (o "Controller" do MVC).
const express = require('express');
const modelo = require('../models/usuarios');

const router = express.Router();

const SENHA_MINIMA = 6;
// O bcrypt só usa os 72 primeiros bytes da senha; mais que isso seria ignorado em silêncio.
const SENHA_MAXIMA_BYTES = 72;
const NOME_MAXIMO = 100;
const EMAIL_MAXIMO = 254;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function texto(valor) {
  return typeof valor === 'string' ? valor : '';
}

// Confere os campos e devolve um objeto { campo: mensagem } só com os que têm problema.
// A tela mostra cada mensagem ao lado do campo certo (RNF04).
function validar({ nome, email, senha, confirmarSenha }) {
  const erros = {};

  if (nome === '') {
    erros.nome = 'Informe o seu nome';
  } else if (nome.length > NOME_MAXIMO) {
    erros.nome = `O nome pode ter no máximo ${NOME_MAXIMO} caracteres`;
  }

  if (email === '') {
    erros.email = 'Informe o seu e-mail';
  } else if (email.length > EMAIL_MAXIMO || !FORMATO_EMAIL.test(email)) {
    erros.email = 'Informe um e-mail válido';
  }

  if (senha.length < SENHA_MINIMA) {
    erros.senha = 'A senha precisa ter pelo menos 6 caracteres';
  } else if (Buffer.byteLength(senha, 'utf8') > SENHA_MAXIMA_BYTES) {
    erros.senha = 'A senha é longa demais. Use no máximo 72 caracteres';
  }

  // Se a senha já tem erro, avisar da confirmação só atrapalha: confere depois que ela estiver certa.
  if (!erros.senha && senha !== confirmarSenha) {
    erros.confirmarSenha = 'As senhas não são iguais';
  }

  return erros;
}

// POST /api/usuarios  (RF05) - cria uma conta; qualquer visitante pode chamar.
router.post('/', async (req, res) => {
  try {
    const corpo = req.body || {};
    const dados = {
      nome: texto(corpo.nome).trim(),
      // E-mail sem diferenciar maiúsculas e minúsculas: "Marina@..." e "marina@..." são a mesma conta.
      email: texto(corpo.email).trim().toLowerCase(),
      senha: texto(corpo.senha),
      confirmarSenha: texto(corpo.confirmarSenha),
    };

    const campos = validar(dados);
    if (Object.keys(campos).length > 0) {
      return res.status(400).json({ erro: 'Corrija os campos indicados', campos });
    }

    const usuario = await modelo.criar(dados);
    // RNF07: a resposta não tem hash nem senha. O login é um passo separado (RF06).
    res.status(201).json({ mensagem: 'Conta criada. Faça login.', usuario: { id: usuario.id } });
  } catch (erro) {
    if (erro.codigo === 'EMAIL_REPETIDO') {
      return res
        .status(409)
        .json({ erro: 'E-mail já cadastrado', campos: { email: 'E-mail já cadastrado' } });
    }
    // Não registra a senha nem o corpo da requisição no log (RNF02).
    console.error('Erro ao criar usuário:', erro.message);
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

module.exports = router;

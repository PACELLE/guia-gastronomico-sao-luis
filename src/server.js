// Servidor do Guia Gastronômico de São Luís (Express).
// Entrega as páginas da pasta public/ e responde à API em /api.
require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'troque-por-um-texto-longo-e-aleatorio') {
  throw new Error('Configure SESSION_SECRET no .env com uma chave aleatória própria.');
}

const app = express();
const PORTA = process.env.PORT || 3000;
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// Lê o corpo das requisições em JSON (usado pelas rotas da API).
app.use(express.json());

// Entrega os arquivos HTML, CSS e JS do navegador.
app.use(express.static(path.join(__dirname, '..', 'public')));

// Sessão compartilhada pelas rotas da API. O prazo renova a cada requisição.
// MemoryStore serve ao desenvolvimento com um processo; veja docs/rf06.md para publicação.
app.use('/api', session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 2 * 60 * 60 * 1000,
  },
}));

// Rota de teste: confirma que o servidor está no ar.
app.get('/api/saude', (req, res) => {
  res.json({ status: 'ok' });
});

// Rotas da API (uma por assunto, em src/routes/).
app.use('/api/estabelecimentos', require('./routes/estabelecimentos'));
app.use('/api/avaliacoes', require('./routes/avaliacoes'));
app.use('/api/categorias', require('./routes/categorias'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/usuarios', require('./routes/usuarios'));

// Qualquer outra rota /api responde 404 em JSON.
app.use('/api', (req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

// JSON quebrado no corpo da requisição responde 400 em JSON (em vez de uma página HTML de erro).
app.use('/api', (erro, req, res, next) => {
  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'Corpo da requisição inválido' });
  }
  console.error('Erro na API:', erro.message);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

// Só abre a porta quando o arquivo é executado direto (npm start), não quando importado.
if (require.main === module) {
  app.listen(PORTA, () => {
    console.log(`Servidor rodando em http://localhost:${PORTA}`);
  });
}

module.exports = app;

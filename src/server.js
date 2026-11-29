// Servidor do Guia Gastronômico de São Luís (Express).
// Entrega as páginas da pasta public/ e responde à API em /api.
require('dotenv').config();

const path = require('path');
const express = require('express');

const app = express();
const PORTA = process.env.PORT || 3000;

// Lê o corpo das requisições em JSON (usado pelas rotas da API).
app.use(express.json());

// Entrega os arquivos HTML, CSS e JS do navegador.
app.use(express.static(path.join(__dirname, '..', 'public')));

// Rota de teste: confirma que o servidor está no ar.
app.get('/api/saude', (req, res) => {
  res.json({ status: 'ok' });
});

// Rotas da API (uma por assunto, em src/routes/).
app.use('/api/estabelecimentos', require('./routes/estabelecimentos'));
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

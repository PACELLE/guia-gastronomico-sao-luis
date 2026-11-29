// Consultas ao banco sobre avaliações (RF07).
// Todas usam parâmetros ($1, $2...): nunca montam SQL com texto digitado (RNF02).
const { consultar } = require('../db');

async function estabelecimentoExiste(id) {
  const resultado = await consultar('SELECT id FROM estabelecimentos WHERE id = $1', [id]);
  return resultado.rows.length > 0;
}

// RF07: salva uma avaliação de um usuário logado para um estabelecimento.
async function criar({ usuarioId, estabelecimentoId, nota, comentario }) {
  const existe = await estabelecimentoExiste(estabelecimentoId);
  if (!existe) {
    const erro = new Error('Estabelecimento não encontrado');
    erro.codigo = 'ESTABELECIMENTO_NAO_ENCONTRADO';
    throw erro;
  }

  try {
    const resultado = await consultar(
      `INSERT INTO avaliacoes (usuario_id, estabelecimento_id, nota, comentario)
       VALUES ($1, $2, $3, $4)
       RETURNING id, usuario_id, estabelecimento_id, nota, comentario, data`,
      [usuarioId, estabelecimentoId, nota, comentario]
    );
    return resultado.rows[0];
  } catch (erro) {
    // Restrição UNIQUE (usuario_id, estabelecimento_id): 1 avaliação por usuário/local.
    if (erro.code === '23505') {
      const duplicada = new Error('Você já avaliou este estabelecimento.');
      duplicada.codigo = 'AVALIACAO_DUPLICADA';
      throw duplicada;
    }
    throw erro;
  }
}

module.exports = { criar };

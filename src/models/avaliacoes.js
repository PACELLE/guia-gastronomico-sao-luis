// Consultas ao banco sobre avaliações (RF07).
// Todas usam parâmetros ($1, $2...): nunca montam SQL com texto digitado (RNF02).
const db = require('../db');

async function estabelecimentoExiste(id) {
  const resultado = await db.consultar('SELECT id FROM estabelecimentos WHERE id = $1', [id]);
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
    const resultado = await db.consultar(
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

// A escrita sempre verifica o dono no próprio SQL. A consulta posterior apenas
// distingue avaliação inexistente (404) de avaliação alheia (403), sem alterá-la.
async function informarFalhaDeAutoria(id) {
  const resultado = await db.consultar('SELECT id FROM avaliacoes WHERE id = $1', [id]);
  const existe = resultado.rows.length > 0;
  const erro = new Error(existe ? 'Acesso negado' : 'Avaliação não encontrada');
  erro.codigo = existe ? 'ACESSO_NEGADO' : 'AVALIACAO_NAO_ENCONTRADA';
  throw erro;
}

async function atualizar({ id, usuarioId, nota, comentario }) {
  const resultado = await db.consultar(
    `UPDATE avaliacoes
        SET nota = $1, comentario = $2
      WHERE id = $3 AND usuario_id = $4
      RETURNING id, estabelecimento_id, nota, comentario, data`,
    [nota, comentario, id, usuarioId]
  );
  if (!resultado.rows.length) await informarFalhaDeAutoria(id);
  return resultado.rows[0];
}

async function excluir({ id, usuarioId }) {
  const resultado = await db.consultar(
    'DELETE FROM avaliacoes WHERE id = $1 AND usuario_id = $2 RETURNING id',
    [id, usuarioId]
  );
  if (!resultado.rows.length) await informarFalhaDeAutoria(id);
}

module.exports = { criar, atualizar, excluir };

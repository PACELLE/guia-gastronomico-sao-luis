// Consultas ao banco sobre categorias (RF09).
// Todas usam parâmetros ($1, $2...): nunca montam SQL com texto digitado (RNF02).
const db = require('../db');

// Lista as categorias em ordem alfabética, com quantos estabelecimentos cada uma tem.
async function listar() {
  const resultado = await db.consultar(
    `SELECT c.id, c.nome, COUNT(e.id)::int AS total_estabelecimentos
       FROM categorias c
       LEFT JOIN estabelecimentos e ON e.categoria_id = c.id
      GROUP BY c.id
      ORDER BY c.nome`
  );
  return resultado.rows;
}

// O UNIQUE da tabela diferencia maiúsculas; aqui "lanches" e "Lanches" contam como iguais.
async function nomeEmUso(nome, ignorarId = 0) {
  const resultado = await db.consultar(
    'SELECT id FROM categorias WHERE LOWER(nome) = LOWER($1) AND id <> $2',
    [nome, ignorarId]
  );
  return resultado.rows.length > 0;
}

function erroComCodigo(mensagem, codigo) {
  const erro = new Error(mensagem);
  erro.codigo = codigo;
  return erro;
}

// 23505 = violou o UNIQUE (outra requisição gravou o mesmo nome ao mesmo tempo).
function tratarDuplicada(erro) {
  if (erro.code === '23505') {
    return erroComCodigo('Categoria já cadastrada', 'CATEGORIA_DUPLICADA');
  }
  return erro;
}

async function criar(nome) {
  if (await nomeEmUso(nome)) {
    throw erroComCodigo('Categoria já cadastrada', 'CATEGORIA_DUPLICADA');
  }
  try {
    const resultado = await db.consultar(
      'INSERT INTO categorias (nome) VALUES ($1) RETURNING id, nome',
      [nome]
    );
    return resultado.rows[0];
  } catch (erro) {
    throw tratarDuplicada(erro);
  }
}

// Devolve null se o id não existe.
async function atualizar(id, nome) {
  if (await nomeEmUso(nome, id)) {
    throw erroComCodigo('Categoria já cadastrada', 'CATEGORIA_DUPLICADA');
  }
  try {
    const resultado = await db.consultar(
      'UPDATE categorias SET nome = $1 WHERE id = $2 RETURNING id, nome',
      [nome, id]
    );
    return resultado.rows[0] || null;
  } catch (erro) {
    throw tratarDuplicada(erro);
  }
}

// Categoria com estabelecimentos não é excluída (PRD, seção 8). A conferência
// fica no próprio DELETE; o ON DELETE RESTRICT do banco (erro 23503) cobre o caso
// de um estabelecimento ser cadastrado no meio do caminho.
// Devolve false se o id não existe.
async function excluir(id) {
  try {
    const resultado = await db.consultar(
      `DELETE FROM categorias c
        WHERE c.id = $1
          AND NOT EXISTS (SELECT 1 FROM estabelecimentos e WHERE e.categoria_id = c.id)
        RETURNING c.id`,
      [id]
    );
    if (resultado.rows.length > 0) {
      return true;
    }
    const existe = await db.consultar('SELECT id FROM categorias WHERE id = $1', [id]);
    if (existe.rows.length > 0) {
      throw erroComCodigo('Categoria em uso', 'CATEGORIA_EM_USO');
    }
    return false;
  } catch (erro) {
    if (erro.code === '23503') {
      throw erroComCodigo('Categoria em uso', 'CATEGORIA_EM_USO');
    }
    throw erro;
  }
}

module.exports = { listar, criar, atualizar, excluir };

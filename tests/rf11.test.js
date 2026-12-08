// RF11: nota média e número de avaliações de cada estabelecimento.
// Critério do PRD: com as notas 4, 5 e 5 aparece "4,7 (3 avaliações)";
// sem avaliações aparece "Sem avaliações ainda".
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

process.env.SESSION_SECRET = 'chave-exclusiva-dos-testes-automatizados';
process.env.NODE_ENV = 'test';

const db = require('../src/db');
const app = require('../src/server');

// Carrega public/js/formatar.js como o navegador faz (funções globais).
function carregarFormatar() {
  const contexto = vm.createContext({});
  const codigo = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'formatar.js'), 'utf8');
  vm.runInContext(codigo, contexto);
  return contexto;
}

test('RF11: formatarNota mostra média com vírgula e o total de avaliações', () => {
  const { formatarNota } = carregarFormatar();
  assert.equal(formatarNota(4.7, 3), '4,7 (3 avaliações)');
  assert.equal(formatarNota(4, 1), '4,0 (1 avaliação)');
  assert.equal(formatarNota(5, 2), '5,0 (2 avaliações)');
  assert.equal(formatarNota(null, 0), 'Sem avaliações ainda');
});

test('RF11: a API devolve media e total_avaliacoes como números, calculados pelo banco', async (t) => {
  const consultarOriginal = db.consultar;
  const sqls = [];
  // O driver pg devolve NUMERIC e COUNT como texto; a API converte.
  db.consultar = async (sql) => {
    sqls.push(sql);
    if (sql.includes('FROM avaliacoes a') && sql.includes('JOIN usuarios')) {
      return { rows: [] };
    }
    if (sql.includes('WHERE e.id = $1')) {
      return { rows: [{ id: 1, nome: 'Casa do Cuxá', media: '4.7', total_avaliacoes: '3' }] };
    }
    return {
      rows: [
        { id: 1, nome: 'Casa do Cuxá', categoria: 'Comida Típica', media: '4.7', total_avaliacoes: '3' },
        { id: 2, nome: "Peixaria Ponta d'Areia", categoria: 'Frutos do Mar', media: null, total_avaliacoes: '0' },
      ],
    };
  };

  const servidor = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  t.after(async () => {
    db.consultar = consultarOriginal;
    await new Promise((resolve) => servidor.close(resolve));
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;

  const lista = await (await fetch(`${base}/api/estabelecimentos`)).json();
  assert.deepEqual(
    lista.map(({ media, total_avaliacoes }) => ({ media, total_avaliacoes })),
    [{ media: 4.7, total_avaliacoes: 3 }, { media: null, total_avaliacoes: 0 }]
  );

  const detalhes = await (await fetch(`${base}/api/estabelecimentos/1`)).json();
  assert.equal(detalhes.media, 4.7);
  assert.equal(detalhes.total_avaliacoes, 3);

  // A média não é guardada: é calculada a partir das avaliações (PRD, seção 8).
  assert.ok(sqls.every((sql) => !sql.includes('media') || sql.includes('ROUND(AVG(a.nota), 1)')));
});

// Área do administrador: cadastrar, renomear e excluir categorias (RF09).
// Também preenche a lista de categorias do formulário de estabelecimento (RF08).
// Textos vindos do servidor são exibidos com textContent (RNF08).
(function () {
  const form = document.getElementById('form-categoria');
  const campoIdEdicao = document.getElementById('categoria-id-edicao');
  const campoNome = document.getElementById('nome-categoria');
  const rotuloNome = document.getElementById('rotulo-nome-categoria');
  const erroNome = document.getElementById('erro-nome-categoria');
  const btnSalvar = document.getElementById('btn-salvar-categoria');
  const btnCancelar = document.getElementById('btn-cancelar-categoria');
  const feedback = document.getElementById('feedback-categorias');
  const corpoTabela = document.getElementById('corpo-tabela-categorias');
  const selectEstabelecimento = document.getElementById('categoria_id');

  // Sem login ou sem perfil admin, esconde o painel (o servidor já recusou: RNF03).
  function mostrarAcessoNegado() {
    document.getElementById('painel-admin').hidden = true;
    document.getElementById('painel-acesso-negado').hidden = false;
    document.getElementById('mensagem-acesso-negado').textContent = 'Esta área é só para administradores. Entre com uma conta de administrador para gerenciar os estabelecimentos.';
  }

  function mostrarErroNome(texto) {
    erroNome.textContent = texto;
    campoNome.setAttribute('aria-invalid', 'true');
    campoNome.focus();
  }

  function limparErroNome() {
    erroNome.textContent = '';
    campoNome.removeAttribute('aria-invalid');
  }

  function sairDaEdicao() {
    campoIdEdicao.value = '';
    campoNome.value = '';
    rotuloNome.textContent = 'Nova categoria';
    btnSalvar.textContent = 'Adicionar categoria';
    btnCancelar.hidden = true;
    limparErroNome();
  }

  function entrarNaEdicao(categoria) {
    campoIdEdicao.value = categoria.id;
    campoNome.value = categoria.nome;
    rotuloNome.textContent = `Novo nome para "${categoria.nome}"`;
    btnSalvar.textContent = 'Salvar nome';
    btnCancelar.hidden = false;
    feedback.textContent = '';
    limparErroNome();
    campoNome.focus();
  }

  // Mantém a escolha atual do formulário de estabelecimento ao recriar as opções.
  function preencherSelect(categorias) {
    const escolhida = selectEstabelecimento.value;
    const primeira = document.createElement('option');
    primeira.value = '';
    primeira.textContent = 'Escolha uma categoria';
    const opcoes = categorias.map((categoria) => {
      const opcao = document.createElement('option');
      opcao.value = String(categoria.id);
      opcao.textContent = categoria.nome;
      return opcao;
    });
    selectEstabelecimento.replaceChildren(primeira, ...opcoes);
    selectEstabelecimento.value = escolhida;
  }

  function renderizarTabela(categorias) {
    if (!categorias.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.textContent = 'Nenhuma categoria cadastrada.';
      tr.appendChild(td);
      corpoTabela.replaceChildren(tr);
      return;
    }

    corpoTabela.replaceChildren(...categorias.map((categoria) => {
      const tr = document.createElement('tr');

      const tdNome = document.createElement('td');
      tdNome.textContent = categoria.nome;

      const tdTotal = document.createElement('td');
      tdTotal.textContent = String(categoria.total_estabelecimentos);

      const tdAcoes = document.createElement('td');
      const btnEditar = document.createElement('button');
      btnEditar.type = 'button';
      btnEditar.textContent = 'Editar';
      btnEditar.setAttribute('aria-label', `Editar categoria ${categoria.nome}`);
      btnEditar.addEventListener('click', () => entrarNaEdicao(categoria));

      const btnExcluir = document.createElement('button');
      btnExcluir.type = 'button';
      btnExcluir.textContent = 'Excluir';
      btnExcluir.style.marginLeft = '8px';
      btnExcluir.setAttribute('aria-label', `Excluir categoria ${categoria.nome}`);
      btnExcluir.addEventListener('click', () => excluir(categoria));

      tdAcoes.append(btnEditar, btnExcluir);
      tr.append(tdNome, tdTotal, tdAcoes);
      return tr;
    }));
  }

  async function carregar() {
    try {
      const resp = await fetch('/api/categorias', { credentials: 'same-origin' });
      if (!resp.ok) throw new Error(`Resposta ${resp.status}`);
      const categorias = await resp.json();
      preencherSelect(categorias);
      renderizarTabela(categorias);
    } catch (_) {
      feedback.textContent = 'Não foi possível carregar as categorias.';
    }
  }

  async function excluir(categoria) {
    if (!window.confirm(`Deseja realmente excluir a categoria "${categoria.nome}"?`)) {
      return;
    }
    feedback.textContent = '';
    try {
      const resp = await fetch(`/api/categorias/${encodeURIComponent(categoria.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (resp.status === 401 || resp.status === 403) {
        mostrarAcessoNegado();
        return;
      }
      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        // Ex.: 409 "Categoria em uso": nada foi excluído.
        feedback.textContent = dados.erro || 'Não foi possível excluir a categoria.';
        return;
      }
      if (String(campoIdEdicao.value) === String(categoria.id)) {
        sairDaEdicao();
      }
      feedback.textContent = `Categoria "${categoria.nome}" excluída.`;
      await carregar();
    } catch (_) {
      feedback.textContent = 'Erro de conexão ao excluir a categoria.';
    }
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    feedback.textContent = '';
    limparErroNome();

    const nome = campoNome.value.trim();
    if (!nome) {
      mostrarErroNome('Informe o nome da categoria');
      return;
    }

    const idEdicao = campoIdEdicao.value;
    const url = idEdicao ? `/api/categorias/${encodeURIComponent(idEdicao)}` : '/api/categorias';

    btnSalvar.disabled = true;
    try {
      const resp = await fetch(url, {
        method: idEdicao ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ nome }),
      });
      if (resp.status === 401 || resp.status === 403) {
        mostrarAcessoNegado();
        return;
      }
      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        // Erro do nome (vazio, repetido...) fica ao lado do campo, sem apagar o que foi digitado (RNF04).
        if (dados.erros && dados.erros.nome) {
          mostrarErroNome(dados.erros.nome);
        } else {
          feedback.textContent = dados.erro || 'Não foi possível salvar a categoria.';
        }
        return;
      }
      sairDaEdicao();
      feedback.textContent = idEdicao
        ? `Categoria renomeada para "${dados.nome}".`
        : `Categoria "${dados.nome}" cadastrada.`;
      await carregar();
    } catch (_) {
      feedback.textContent = 'Erro de conexão ao salvar a categoria.';
    } finally {
      btnSalvar.disabled = false;
    }
  });

  btnCancelar.addEventListener('click', () => {
    sairDaEdicao();
    feedback.textContent = '';
  });

  window.CategoriasAdmin = { carregar };
})();

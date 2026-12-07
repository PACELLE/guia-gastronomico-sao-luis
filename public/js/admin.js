// Lógica da área do administrador para CRUD de estabelecimentos (RF08).
(function () {
  const painelNegado = document.getElementById('painel-acesso-negado');
  const msgNegado = document.getElementById('mensagem-acesso-negado');
  const painelAdmin = document.getElementById('painel-admin');

  const tituloForm = document.getElementById('titulo-formulario');
  const feedbackForm = document.getElementById('feedback-formulario');
  const form = document.getElementById('form-estabelecimento');
  const campoId = document.getElementById('estabelecimento-id');
  const campoNome = document.getElementById('nome');
  const campoCategoria = document.getElementById('categoria_id');
  const campoEndereco = document.getElementById('endereco');
  const campoHorario = document.getElementById('horario');
  const campoFaixa = document.getElementById('faixa_preco');
  const campoDescricao = document.getElementById('descricao');
  const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

  const feedbackLista = document.getElementById('feedback-lista');
  const corpoTabela = document.getElementById('corpo-tabela-estabelecimentos');

  function mostrarAcessoNegado() {
    painelAdmin.hidden = true;
    painelNegado.hidden = false;
    msgNegado.textContent = 'Acesso negado';
  }

  function mostrarPainelAdmin() {
    painelNegado.hidden = true;
    painelAdmin.hidden = false;
  }

  function limparFormulario() {
    campoId.value = '';
    form.reset();
    tituloForm.textContent = 'Cadastrar estabelecimento';
    btnCancelarEdicao.hidden = true;
  }

  function preencherFormularioParaEdicao(est) {
    campoId.value = est.id;
    campoNome.value = est.nome || '';
    campoCategoria.value = est.categoria_id || '';
    campoEndereco.value = est.endereco || '';
    campoHorario.value = est.horario || '';
    campoFaixa.value = est.faixa_preco || '';
    campoDescricao.value = est.descricao || '';
    tituloForm.textContent = 'Editar estabelecimento';
    btnCancelarEdicao.hidden = false;
    feedbackForm.textContent = '';
    campoNome.focus();
  }

  function extrairListaEstabelecimentos(dados) {
    if (Array.isArray(dados)) return dados;
    if (dados && Array.isArray(dados.estabelecimentos)) return dados.estabelecimentos;
    return [];
  }

  function renderizarTabela(lista) {
    corpoTabela.textContent = '';

    if (!lista.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.textContent = 'Nenhum estabelecimento cadastrado.';
      tr.appendChild(td);
      corpoTabela.appendChild(tr);
      return;
    }

    lista.forEach((est) => {
      const tr = document.createElement('tr');

      const tdNome = document.createElement('td');
      tdNome.textContent = est.nome || '';

      const tdEndereco = document.createElement('td');
      tdEndereco.textContent = est.endereco || '';

      const tdHorario = document.createElement('td');
      tdHorario.textContent = est.horario || '';

      const tdFaixa = document.createElement('td');
      tdFaixa.textContent = est.faixa_preco || '';

      const tdAcoes = document.createElement('td');

      const btnEditar = document.createElement('button');
      btnEditar.type = 'button';
      btnEditar.textContent = 'Editar';
      btnEditar.addEventListener('click', () => preencherFormularioParaEdicao(est));

      const btnExcluir = document.createElement('button');
      btnExcluir.type = 'button';
      btnExcluir.textContent = 'Excluir';
      btnExcluir.style.marginLeft = '8px';
      btnExcluir.addEventListener('click', () => excluirEstabelecimento(est));

      tdAcoes.appendChild(btnEditar);
      tdAcoes.appendChild(btnExcluir);

      tr.appendChild(tdNome);
      tr.appendChild(tdEndereco);
      tr.appendChild(tdHorario);
      tr.appendChild(tdFaixa);
      tr.appendChild(tdAcoes);

      corpoTabela.appendChild(tr);
    });
  }

  async function carregarEstabelecimentos() {
    feedbackLista.textContent = 'A carregar estabelecimentos...';
    try {
      const resp = await fetch('/api/estabelecimentos', {
        credentials: 'same-origin',
      });
      if (!resp.ok) {
        feedbackLista.textContent = 'Não foi possível carregar os estabelecimentos.';
        return;
      }
      const dados = await resp.json();
      const lista = extrairListaEstabelecimentos(dados);
      renderizarTabela(lista);
      feedbackLista.textContent = '';
      // RF09: a contagem de estabelecimentos por categoria muda junto.
      if (window.CategoriasAdmin) {
        await window.CategoriasAdmin.carregar();
      }
    } catch (_) {
      feedbackLista.textContent = 'Erro de ligação ao carregar estabelecimentos.';
    }
  }

  async function excluirEstabelecimento(est) {
    const confirmado = window.confirm(
      `Deseja realmente excluir "${est.nome || 'este estabelecimento'}"?`
    );
    if (!confirmado) {
      return;
    }

    try {
      const resp = await fetch(`/api/estabelecimentos/${encodeURIComponent(est.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });

      if (resp.status === 401 || resp.status === 403) {
        mostrarAcessoNegado();
        return;
      }

      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        feedbackForm.textContent = dados.erro || 'Não foi possível excluir o estabelecimento.';
        return;
      }

      if (campoId.value && String(campoId.value) === String(est.id)) {
        limparFormulario();
      }
      feedbackForm.textContent = 'Estabelecimento excluído com sucesso.';
      await carregarEstabelecimentos();
    } catch (_) {
      feedbackForm.textContent = 'Erro de ligação ao excluir estabelecimento.';
    }
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    feedbackForm.textContent = '';

    const endereco = campoEndereco.value.trim();
    if (!endereco) {
      feedbackForm.textContent = 'Informe o endereço';
      campoEndereco.focus();
      return;
    }

    const payload = {
      nome: campoNome.value.trim(),
      categoria_id: campoCategoria.value ? Number(campoCategoria.value) : null,
      endereco,
      horario: campoHorario.value.trim(),
      faixa_preco: campoFaixa.value.trim(),
      descricao: campoDescricao.value.trim(),
    };

    const idEdicao = campoId.value.trim();
    const url = idEdicao
      ? `/api/estabelecimentos/${encodeURIComponent(idEdicao)}`
      : '/api/estabelecimentos';
    const metodo = idEdicao ? 'PUT' : 'POST';

    try {
      const resp = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });

      if (resp.status === 401 || resp.status === 403) {
        const dadosErro = await resp.json().catch(() => ({}));
        if (!idEdicao && resp.status === 403) {
          feedbackForm.textContent = dadosErro.erro || 'Acesso negado';
        } else {
          mostrarAcessoNegado();
        }
        return;
      }

      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        feedbackForm.textContent = dados.erro || 'Não foi possível guardar o estabelecimento.';
        return;
      }

      const eraEdicao = Boolean(idEdicao);
      limparFormulario();
      feedbackForm.textContent = eraEdicao
        ? 'Estabelecimento atualizado com sucesso.'
        : 'Estabelecimento cadastrado com sucesso.';
      await carregarEstabelecimentos();
    } catch (_) {
      feedbackForm.textContent = 'Erro de ligação ao guardar o estabelecimento.';
    }
  });

  btnCancelarEdicao.addEventListener('click', () => {
    limparFormulario();
    feedbackForm.textContent = '';
  });

  async function iniciar() {
    const usuario = window.SessaoGuia
      ? await window.SessaoGuia.obterSessao(true)
      : null;

    if (!window.SessaoGuia || !window.SessaoGuia.ehAdmin(usuario)) {
      mostrarAcessoNegado();
      return;
    }

    mostrarPainelAdmin();
    await carregarEstabelecimentos();
  }

  iniciar();
})();
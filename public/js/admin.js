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
    msgNegado.textContent = 'Esta área é só para administradores. Entre com uma conta de administrador para gerenciar os estabelecimentos.';
  }

  function mostrarPainelAdmin() {
    painelNegado.hidden = true;
    painelAdmin.hidden = false;
  }

  // RNF04: cada erro aparece ao lado do seu campo (parágrafo erro-<id do campo>).
  const CAMPOS_OBRIGATORIOS = [campoNome, campoCategoria, campoEndereco, campoHorario, campoFaixa];

  function mostrarErroCampo(campo, texto) {
    const area = document.getElementById(`erro-${campo.id}`);
    if (area) {
      area.textContent = texto;
    }
    campo.setAttribute('aria-invalid', texto ? 'true' : 'false');
  }

  function limparErrosDosCampos() {
    CAMPOS_OBRIGATORIOS.forEach((campo) => mostrarErroCampo(campo, ''));
  }

  // Confere os campos obrigatórios antes de enviar; devolve o primeiro campo com erro.
  function validarFormulario() {
    const mensagens = [
      [campoNome, campoNome.value.trim() ? '' : 'Informe o nome'],
      [campoCategoria, campoCategoria.value ? '' : 'Escolha uma categoria'],
      [campoEndereco, campoEndereco.value.trim() ? '' : 'Informe o endereço'],
      [campoHorario, campoHorario.value.trim() ? '' : 'Informe o horário'],
      [campoFaixa, campoFaixa.value ? '' : 'Escolha a faixa de preço'],
    ];
    let primeiroComErro = null;
    mensagens.forEach(([campo, texto]) => {
      mostrarErroCampo(campo, texto);
      if (texto && !primeiroComErro) {
        primeiroComErro = campo;
      }
    });
    return primeiroComErro;
  }

  function limparFormulario() {
    campoId.value = '';
    form.reset();
    limparErrosDosCampos();
    tituloForm.textContent = 'Cadastrar Estabelecimento';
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
    tituloForm.textContent = 'Editar Estabelecimento';
    btnCancelarEdicao.hidden = false;
    feedbackForm.textContent = '';
    limparErrosDosCampos();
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
      // O nome do estabelecimento no rótulo diz ao leitor de tela qual linha o botão altera.
      btnEditar.setAttribute('aria-label', `Editar ${est.nome || 'estabelecimento'}`);
      btnEditar.addEventListener('click', () => preencherFormularioParaEdicao(est));

      const btnExcluir = document.createElement('button');
      btnExcluir.type = 'button';
      btnExcluir.textContent = 'Excluir';
      btnExcluir.setAttribute('aria-label', `Excluir ${est.nome || 'estabelecimento'}`);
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
    feedbackLista.textContent = 'Carregando estabelecimentos...';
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
      feedbackLista.textContent = 'Erro de conexão ao carregar os estabelecimentos.';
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
      feedbackForm.textContent = 'Erro de conexão ao excluir o estabelecimento.';
    }
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    feedbackForm.textContent = '';

    const primeiroComErro = validarFormulario();
    if (primeiroComErro) {
      primeiroComErro.focus();
      return;
    }

    const payload = {
      nome: campoNome.value.trim(),
      categoria_id: campoCategoria.value ? Number(campoCategoria.value) : null,
      endereco: campoEndereco.value.trim(),
      horario: campoHorario.value.trim(),
      faixa_preco: campoFaixa.value,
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
        // Erros de validação do servidor (400) vão para o campo certo; o resto, para o topo.
        const errosPorCampo = dados.erros || {};
        const camposComErro = CAMPOS_OBRIGATORIOS.filter((campo) => errosPorCampo[campo.id]);
        if (camposComErro.length) {
          camposComErro.forEach((campo) => mostrarErroCampo(campo, errosPorCampo[campo.id]));
          camposComErro[0].focus();
        } else {
          feedbackForm.textContent = dados.erro || 'Não foi possível salvar o estabelecimento.';
        }
        return;
      }

      const eraEdicao = Boolean(idEdicao);
      limparFormulario();
      feedbackForm.textContent = eraEdicao
        ? 'Estabelecimento atualizado com sucesso.'
        : 'Estabelecimento cadastrado com sucesso.';
      await carregarEstabelecimentos();
    } catch (_) {
      feedbackForm.textContent = 'Erro de conexão ao salvar o estabelecimento.';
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

    // RNF03: visitante sem login vai para o login e volta para cá depois de entrar;
    // usuário logado sem perfil de administrador vê "Acesso negado".
    if (window.SessaoGuia && !usuario) {
      window.location.href = 'login.html?retorno=admin.html';
      return;
    }

    if (!window.SessaoGuia || !window.SessaoGuia.ehAdmin(usuario)) {
      mostrarAcessoNegado();
      return;
    }

    mostrarPainelAdmin();
    await carregarEstabelecimentos();
  }

  iniciar();
})();
// Tela de avaliar estabelecimento (RF07).
// Carrega o nome do estabelecimento pela API, valida nota/comentário e envia o POST.
document.addEventListener('DOMContentLoaded', async () => {
  const idDoEstabelecimento = new URLSearchParams(window.location.search).get('id');

  const formulario = document.getElementById('form-avaliacao');
  const nomeEstabelecimento = document.getElementById('nome-estabelecimento');
  const avisoLogin = document.getElementById('aviso-login');
  const areaMensagem = document.getElementById('mensagem-avaliacao');
  const campoNota = document.getElementById('nota');
  const campoComentario = document.getElementById('comentario');
  const botaoEnviar = document.getElementById('btn-enviar');
  const linkVoltar = document.getElementById('link-voltar');
  const erroNota = document.getElementById('erro-nota');
  const erroComentario = document.getElementById('erro-comentario');

  // RNF04: o erro aparece ao lado do campo, que é marcado como inválido; o que foi digitado fica.
  function mostrarErroCampo(campo, areaErro, texto) {
    areaErro.textContent = texto;
    campo.setAttribute('aria-invalid', texto ? 'true' : 'false');
  }

  function limparErrosDosCampos() {
    mostrarErroCampo(campoNota, erroNota, '');
    mostrarErroCampo(campoComentario, erroComentario, '');
  }

  function mostrarMensagem(texto, tipo = '') {
    areaMensagem.textContent = texto;
    areaMensagem.className = 'mensagem';
    if (tipo === 'erro') {
      areaMensagem.classList.add('mensagem-erro');
    } else if (tipo === 'sucesso') {
      areaMensagem.classList.add('mensagem-sucesso');
    }
  }

  function definirFormularioDesabilitado(desabilitado) {
    campoNota.disabled = desabilitado;
    campoComentario.disabled = desabilitado;
    botaoEnviar.disabled = desabilitado;
  }

  const urlLogin = idDoEstabelecimento
    ? `login.html?retorno=${encodeURIComponent(`avaliar.html?id=${idDoEstabelecimento}`)}`
    : 'login.html';

  const linkLoginAviso = avisoLogin ? avisoLogin.querySelector('a') : null;
  if (linkLoginAviso) {
    linkLoginAviso.href = urlLogin;
  }

  if (idDoEstabelecimento) {
    const enderecoDosDetalhes = `estabelecimentos.html?id=${encodeURIComponent(idDoEstabelecimento)}`;
    document.querySelectorAll('a[data-detalhes]').forEach((link) => {
      link.href = enderecoDosDetalhes;
    });
    if (formulario) {
      formulario.action = enderecoDosDetalhes;
    }
  }

  // Mantém o formulário bloqueado até confirmar sessão e estabelecimento.
  definirFormularioDesabilitado(true);

  // Confere a sessão: sem login, leva para a tela de login (RF07).
  try {
    const respSessao = await fetch('/api/auth/sessao');
    if (respSessao.status === 401) {
      window.location.href = urlLogin;
      return;
    }
    if (respSessao.ok) {
      const dadosSessao = await respSessao.json();
      if (!dadosSessao.usuario) {
        window.location.href = urlLogin;
        return;
      }
    } else {
      avisoLogin.hidden = false;
    }
  } catch (_) {
    avisoLogin.hidden = false;
  }

  if (!idDoEstabelecimento) {
    nomeEstabelecimento.textContent = 'Nenhum selecionado';
    mostrarMensagem('Nenhum estabelecimento selecionado para avaliar.', 'erro');
    if (linkVoltar) {
      linkVoltar.href = 'index.html';
      linkVoltar.textContent = 'Voltar para a lista';
    }
    return;
  }

  // Carrega o nome real do estabelecimento (GET /api/estabelecimentos/:id).
  try {
    const respLocal = await fetch(`/api/estabelecimentos/${encodeURIComponent(idDoEstabelecimento)}`);
    if (respLocal.status === 404) {
      nomeEstabelecimento.textContent = 'Não encontrado';
      mostrarMensagem('Estabelecimento não encontrado.', 'erro');
      return;
    }
    if (!respLocal.ok) {
      throw new Error(`Resposta ${respLocal.status}`);
    }
    const local = await respLocal.json();
    nomeEstabelecimento.textContent = local.nome;
    document.title = `Avaliar ${local.nome} - Guia Gastronômico de São Luís`;
    definirFormularioDesabilitado(false);
  } catch (_) {
    nomeEstabelecimento.textContent = 'Não foi possível carregar';
    mostrarMensagem('Não foi possível carregar o estabelecimento. Tente novamente.', 'erro');
  }

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mostrarMensagem('');
    limparErrosDosCampos();

    const nota = Number(campoNota.value);
    const comentario = campoComentario.value.trim();
    const notaValida = Number.isInteger(nota) && nota >= 1 && nota <= 5;

    if (!notaValida) {
      mostrarErroCampo(campoNota, erroNota, 'Escolha uma nota de 1 a 5');
    }
    if (!comentario) {
      mostrarErroCampo(campoComentario, erroComentario, 'Escreva um comentário');
    }
    if (!notaValida || !comentario) {
      (notaValida ? campoComentario : campoNota).focus();
      return;
    }

    botaoEnviar.disabled = true;
    botaoEnviar.textContent = 'Enviando avaliação...';

    try {
      const resposta = await fetch(`/api/estabelecimentos/${encodeURIComponent(idDoEstabelecimento)}/avaliacoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nota, comentario }),
      });

      if (resposta.status === 401) {
        window.location.href = urlLogin;
        return;
      }

      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        // Erros de validação vindos do servidor também vão para o campo certo.
        if (dados.erro === 'Escolha uma nota de 1 a 5') {
          mostrarErroCampo(campoNota, erroNota, dados.erro);
        } else if (dados.erro === 'Escreva um comentário') {
          mostrarErroCampo(campoComentario, erroComentario, dados.erro);
        } else {
          mostrarMensagem(dados.erro || 'Não foi possível enviar sua avaliação. Tente novamente.', 'erro');
        }
        botaoEnviar.disabled = false;
        botaoEnviar.textContent = 'Enviar Avaliação';
        return;
      }

      mostrarMensagem('Avaliação enviada com sucesso.', 'sucesso');
      window.location.href = `estabelecimentos.html?id=${encodeURIComponent(idDoEstabelecimento)}`;
    } catch (_) {
      mostrarMensagem('Não foi possível enviar sua avaliação. Verifique a conexão e tente novamente.', 'erro');
      botaoEnviar.disabled = false;
      botaoEnviar.textContent = 'Enviar Avaliação';
    }
  });
});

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

    const nota = Number(campoNota.value);
    if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
      mostrarMensagem('Escolha uma nota de 1 a 5', 'erro');
      campoNota.focus();
      return;
    }

    const comentario = campoComentario.value.trim();
    if (!comentario) {
      mostrarMensagem('Escreva um comentário', 'erro');
      campoComentario.focus();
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
        mostrarMensagem(dados.erro || 'Não foi possível enviar sua avaliação. Tente novamente.', 'erro');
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

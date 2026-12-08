// Cabeçalho conforme a sessão (RF06, RF08, RF12) e apoio ao controle de acesso no front-end.
// Logado: "Início", "Área do administrador" (só admin), "Olá, <primeiro nome>" e "Sair".
// Sem login: o menu fica como está no HTML (com "Entrar").
(function () {
  let sessaoCache = null;

  async function obterSessao(forcarAtualizacao = false) {
    if (sessaoCache !== null && !forcarAtualizacao) {
      return sessaoCache;
    }

    try {
      const resposta = await fetch('/api/auth/sessao', {
        credentials: 'same-origin',
      });
      if (!resposta.ok) {
        sessaoCache = null;
        return null;
      }
      const dados = await resposta.json();
      sessaoCache = dados.usuario || null;
      return sessaoCache;
    } catch (_) {
      sessaoCache = null;
      return null;
    }
  }

  function ehAdmin(usuario) {
    return Boolean(usuario && usuario.perfil === 'admin');
  }

  function criarLink(href, texto, id) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = texto;
    if (id) link.id = id;
    return link;
  }

  // RF12: encerra a sessão no servidor e volta à página inicial, onde "Entrar" reaparece.
  async function sair(botao, aviso) {
    botao.disabled = true;
    aviso.textContent = '';
    try {
      const resposta = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!resposta.ok) throw new Error('Falha no logout');
      sessaoCache = null;
      window.location.href = 'index.html';
    } catch (_) {
      aviso.textContent = 'Não foi possível sair. Tente novamente.';
      botao.disabled = false;
    }
  }

  async function inicializarSessaoUI() {
    const usuario = await obterSessao();
    const nav = document.querySelector('header nav');
    if (!nav || !usuario) return usuario;

    // RNF07: no topo aparece só o primeiro nome.
    const primeiroNome = String(usuario.nome || '').trim().split(/\s+/)[0];

    const itens = [criarLink('index.html', 'Início')];
    if (ehAdmin(usuario)) {
      itens.push(criarLink('admin.html', 'Área do administrador', 'link-admin-sessao'));
    }

    const saudacao = document.createElement('span');
    saudacao.textContent = `Olá, ${primeiroNome}`;

    const botaoSair = document.createElement('button');
    botaoSair.type = 'button';
    botaoSair.id = 'btn-sair';
    botaoSair.textContent = 'Sair';

    const aviso = document.createElement('span');
    aviso.setAttribute('role', 'alert');

    botaoSair.addEventListener('click', () => sair(botaoSair, aviso));
    nav.replaceChildren(...itens, saudacao, botaoSair, aviso);

    return usuario;
  }

  window.SessaoGuia = {
    obterSessao,
    ehAdmin,
    inicializarSessaoUI,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarSessaoUI);
  } else {
    inicializarSessaoUI();
  }
})();

// Gestão da sessão no cabeçalho e apoio ao controlo de acesso no front-end (RF06, RF08, RF12).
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

  async function inicializarSessaoUI() {
    const usuario = await obterSessao();
    const areaSessao =
      document.querySelector('[data-sessao]') ||
      document.getElementById('area-sessao') ||
      document.querySelector('header nav') ||
      document.querySelector('header');

    if (!areaSessao) return usuario;

    const existente = document.getElementById('link-admin-sessao');
    if (existente) existente.remove();

    if (ehAdmin(usuario)) {
      const linkAdmin = document.createElement('a');
      linkAdmin.id = 'link-admin-sessao';
      linkAdmin.href = 'admin.html';
      linkAdmin.textContent = 'Área do administrador';
      linkAdmin.style.marginLeft = '12px';
      areaSessao.appendChild(linkAdmin);
    }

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
// Atualiza a barra de navegação com o primeiro nome do usuário logado (RF06).
document.addEventListener('DOMContentLoaded', async () => {
  const nav = document.querySelector('header nav');
  if (!nav) return;

  try {
    const resposta = await fetch('/api/auth/sessao');
    const dados = await resposta.json();

    if (!dados.usuario) {
      return;
    }

    const primeiroNome = dados.usuario.nome.trim().split(/\s+/)[0];

    nav.innerHTML = `
      <a href="index.html">Início</a>
      <span>Olá, ${primeiroNome}</span>
      <button type="button" id="btn-sair">Sair</button>
    `;

    document.getElementById('btn-sair').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = 'index.html';
    });
  } catch (_) {
    // Se falhar a consulta de sessão, mantém o menu padrão deslogado.
  }
});
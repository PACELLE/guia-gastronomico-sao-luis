// Atualiza a barra de navegação com o primeiro nome do usuário logado (RF06).
document.addEventListener('DOMContentLoaded', async () => {
  const nav = document.querySelector('header nav');
  if (!nav) return;

  try {
    const resposta = await fetch('/api/auth/sessao');
    if (!resposta.ok) return;
    const dados = await resposta.json();

    if (!dados.usuario) {
      return;
    }

    const primeiroNome = dados.usuario.nome.trim().split(/\s+/)[0];

    const inicio = document.createElement('a');
    inicio.href = 'index.html';
    inicio.textContent = 'Início';
    const saudacao = document.createElement('span');
    saudacao.textContent = `Olá, ${primeiroNome}`;
    const sair = document.createElement('button');
    sair.type = 'button';
    sair.id = 'btn-sair';
    sair.textContent = 'Sair';
    const aviso = document.createElement('span');
    aviso.setAttribute('role', 'alert');
    nav.replaceChildren(inicio, saudacao, sair, aviso);

    sair.addEventListener('click', async () => {
      sair.disabled = true;
      aviso.textContent = '';
      try {
        const resposta = await fetch('/api/auth/logout', { method: 'POST' });
        if (!resposta.ok) throw new Error('Falha no logout');
        window.location.href = 'index.html';
      } catch (_) {
        aviso.textContent = 'Não foi possível sair. Tente novamente.';
        sair.disabled = false;
      }
    });
  } catch (_) {
    // Se falhar a consulta de sessão, mantém o menu padrão deslogado.
  }
});

// Controla o formulário de login (RF06).
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form-login');
  const campoEmail = document.getElementById('email');
  const campoSenha = document.getElementById('senha');
  const mensagem = document.getElementById('mensagem-login');

  // Exibe aviso caso o usuário tenha acabado de criar conta (RF05 -> RF06).
  const params = new URLSearchParams(window.location.search);
  if (params.get('criado') === '1' && mensagem) {
    mensagem.textContent = 'Conta criada. Faça login.';
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mensagem.textContent = '';

    try {
      const resposta = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: campoEmail.value.trim(),
          senha: campoSenha.value,
        }),
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        mensagem.textContent = dados.erro || 'E-mail ou senha incorretos';
        return;
      }

      window.location.href = 'index.html';
    } catch (_) {
      mensagem.textContent = 'Erro de conexão ao tentar entrar.';
    }
  });
});
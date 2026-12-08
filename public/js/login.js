// Controla o formulário de login (RF06).
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form-login');
  const campoEmail = document.getElementById('email');
  const campoSenha = document.getElementById('senha');
  const mensagem = document.getElementById('mensagem-login');
  const erroLogin = document.getElementById('erro-login');
  const botao = form ? form.querySelector('button[type="submit"]') : null;

  // RNF04: mostra o erro junto dos campos e marca os dois como inválidos.
  function mostrarErroLogin(texto) {
    erroLogin.textContent = texto;
    const invalido = texto ? 'true' : 'false';
    campoEmail.setAttribute('aria-invalid', invalido);
    campoSenha.setAttribute('aria-invalid', invalido);
  }

  // Exibe aviso caso o usuário tenha acabado de criar conta (RF05 -> RF06).
  const params = new URLSearchParams(window.location.search);
  if (params.get('criado') === '1' && mensagem) {
    mensagem.textContent = 'Conta criada. Faça login.';
  }

  // Aceita apenas retorno seguro para telas internas: detalhes, avaliação ou área do administrador.
  const retorno = params.get('retorno');
  const destino =
    retorno &&
    (/^(avaliar|estabelecimentos)\.html(\?id=[1-9]\d{0,8})?$/.test(retorno) || retorno === 'admin.html')
      ? retorno
      : 'index.html';

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    mensagem.textContent = '';
    mostrarErroLogin('');

    if (botao) {
      botao.disabled = true;
      botao.textContent = 'Entrando...';
    }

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
        mostrarErroLogin(dados.erro || 'E-mail ou senha incorretos');
        campoSenha.focus();
        return;
      }

      window.location.href = destino;
    } catch (_) {
      mensagem.textContent = 'Erro de conexão ao tentar entrar.';
    } finally {
      if (botao) {
        botao.disabled = false;
        botao.textContent = 'Entrar';
      }
    }
  });
});

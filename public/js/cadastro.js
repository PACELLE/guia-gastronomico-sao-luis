// Controla o formulário de cadastro (RF05).
// Todo texto vindo do servidor entra na tela com textContent, nunca com innerHTML (RNF08).
document.addEventListener('DOMContentLoaded', () => {
  const SENHA_MINIMA = 6;
  const form = document.getElementById('form-cadastro');
  const botao = document.getElementById('btn-cadastrar');
  const mensagem = document.getElementById('mensagem-cadastro');

  // Cada campo do formulário e o parágrafo onde aparece a mensagem de erro dele.
  const campos = {
    nome: { entrada: document.getElementById('nome'), erro: document.getElementById('erro-nome') },
    email: { entrada: document.getElementById('email'), erro: document.getElementById('erro-email') },
    senha: { entrada: document.getElementById('senha'), erro: document.getElementById('erro-senha') },
    confirmarSenha: {
      entrada: document.getElementById('confirmar-senha'),
      erro: document.getElementById('erro-confirmar-senha'),
    },
  };

  function limparErros() {
    mensagem.textContent = '';
    Object.values(campos).forEach(({ entrada, erro }) => {
      erro.textContent = '';
      entrada.removeAttribute('aria-invalid');
    });
  }

  // Mostra a mensagem ao lado do campo e o marca como inválido (sem apagar o que foi digitado).
  function mostrarErro(nomeDoCampo, texto) {
    const campo = campos[nomeDoCampo];
    if (!campo) return;
    campo.erro.textContent = texto;
    campo.entrada.setAttribute('aria-invalid', 'true');
  }

  // Confere antes de enviar, para responder na hora. O servidor confere de novo (RNF03: a tela não é a única barreira).
  function validarNoNavegador(dados) {
    const erros = {};
    if (dados.nome === '') erros.nome = 'Informe o seu nome';
    if (dados.email === '') {
      erros.email = 'Informe o seu e-mail';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email)) {
      erros.email = 'Informe um e-mail válido';
    }
    if (dados.senha.length < SENHA_MINIMA) {
      erros.senha = 'A senha precisa ter pelo menos 6 caracteres';
    } else if (dados.senha !== dados.confirmarSenha) {
      erros.confirmarSenha = 'As senhas não são iguais';
    }
    return erros;
  }

  // Leva o foco ao primeiro campo com erro, na ordem em que aparecem na tela.
  function focarPrimeiroErro(erros) {
    const primeiro = Object.keys(campos).find((nome) => erros[nome]);
    if (primeiro) campos[primeiro].entrada.focus();
  }

  function mostrarErros(erros) {
    Object.entries(erros).forEach(([nome, texto]) => mostrarErro(nome, texto));
    focarPrimeiroErro(erros);
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErros();

    const dados = {
      nome: campos.nome.entrada.value.trim(),
      email: campos.email.entrada.value.trim(),
      senha: campos.senha.entrada.value,
      confirmarSenha: campos.confirmarSenha.entrada.value,
    };

    const errosLocais = validarNoNavegador(dados);
    if (Object.keys(errosLocais).length > 0) {
      mostrarErros(errosLocais);
      return;
    }

    // Estado "carregando": o botão avisa e fica desativado para não enviar duas vezes.
    botao.disabled = true;
    botao.textContent = 'Cadastrando...';

    try {
      const resposta = await fetch('/api/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados),
      });

      // Resposta que não é JSON (ex.: página de erro de um proxy) cai no catch abaixo.
      const corpo = await resposta.json();

      if (!resposta.ok) {
        if (corpo.campos && Object.keys(corpo.campos).length > 0) {
          mostrarErros(corpo.campos);
        } else {
          mensagem.textContent = 'Não foi possível criar a conta. Tente novamente.';
        }
        return;
      }

      // Sucesso: a tela de login mostra "Conta criada. Faça login." (RF05 -> RF06).
      window.location.href = 'login.html?criado=1';
    } catch (_) {
      mensagem.textContent = 'Sem conexão com o servidor. Tente novamente.';
    } finally {
      botao.disabled = false;
      botao.textContent = 'Cadastrar';
    }
  });
});

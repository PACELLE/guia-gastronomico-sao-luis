// Tela de detalhes: mostra um estabelecimento e suas avaliações (RF04, RF11).
// RF10: na própria avaliação (pode_editar, decidido pelo servidor) aparecem
// "Editar" e "Remover". O id vem do endereço (estabelecimentos.html?id=1) e os
// dados da API (GET /api/estabelecimentos/:id). Todo texto é exibido com textContent.

const areaMensagem = document.getElementById('mensagem');
const areaDetalhes = document.getElementById('detalhes');
const listaAvaliacoes = document.getElementById('lista-avaliacoes');
const mensagemAvaliacoes = document.getElementById('mensagem-avaliacoes');
const idDoEstabelecimento = new URLSearchParams(window.location.search).get('id');

const NOMES_DAS_NOTAS = {
  5: '5 - Excelente',
  4: '4 - Muito bom',
  3: '3 - Regular',
  2: '2 - Ruim',
  1: '1 - Péssimo',
};

function mostrarMensagem(texto) {
  areaDetalhes.hidden = true;
  areaMensagem.textContent = texto;
}

function avisarNasAvaliacoes(texto) {
  mensagemAvaliacoes.textContent = texto;
}

// Sessão expirada no meio da edição: vai ao login e volta para estes detalhes.
function irParaLogin() {
  const retorno = `estabelecimentos.html?id=${idDoEstabelecimento}`;
  window.location.href = `login.html?retorno=${encodeURIComponent(retorno)}`;
}

function criarBotao(texto, rotuloAcessivel, classe) {
  const botao = criarElemento('button', texto, classe);
  botao.type = 'button';
  botao.setAttribute('aria-label', rotuloAcessivel);
  return botao;
}

// Monta um campo com label ligado e área de erro ao lado (RNF04, RNF06).
function criarCampo(rotulo, entrada, idDoCampo) {
  const grupo = document.createElement('div');
  const label = criarElemento('label', rotulo);
  label.htmlFor = idDoCampo;
  entrada.id = idDoCampo;
  const erro = criarElemento('p', undefined, 'erro-campo');
  erro.id = `erro-${idDoCampo}`;
  erro.setAttribute('role', 'alert');
  entrada.setAttribute('aria-describedby', erro.id);
  grupo.append(label, entrada, erro);
  return { grupo, erro };
}

function mostrarErroCampo(entrada, areaErro, texto) {
  areaErro.textContent = texto || '';
  if (texto) {
    entrada.setAttribute('aria-invalid', 'true');
  } else {
    entrada.removeAttribute('aria-invalid');
  }
}

// Troca o conteúdo da avaliação pelo formulário de edição (Fluxo 3 do PRD).
function abrirEdicao(bloco, avaliacao) {
  const form = criarElemento('form', undefined, 'form-editar-avaliacao');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Editar sua avaliação');

  const campoNota = document.createElement('select');
  Object.keys(NOMES_DAS_NOTAS).reverse().forEach((valor) => {
    const opcao = criarElemento('option', NOMES_DAS_NOTAS[valor]);
    opcao.value = valor;
    campoNota.appendChild(opcao);
  });
  campoNota.value = String(avaliacao.nota);

  const campoComentario = document.createElement('textarea');
  campoComentario.rows = 3;
  campoComentario.value = avaliacao.comentario;

  const nota = criarCampo('Nota (1 a 5)', campoNota, `nota-${avaliacao.id}`);
  const comentario = criarCampo('Comentário', campoComentario, `comentario-${avaliacao.id}`);
  const aviso = criarElemento('p', undefined, 'mensagem');
  aviso.setAttribute('role', 'alert');

  const botaoSalvar = criarElemento('button', 'Salvar');
  botaoSalvar.type = 'submit';
  const botaoCancelar = criarElemento('button', 'Cancelar', 'botao-secundario');
  botaoCancelar.type = 'button';
  const acoes = criarElemento('div', undefined, 'avaliacao-acoes');
  acoes.append(botaoSalvar, botaoCancelar);

  form.append(nota.grupo, comentario.grupo, aviso, acoes);
  const conteudoOriginal = [...bloco.childNodes];
  bloco.replaceChildren(form);
  campoNota.focus();

  botaoCancelar.addEventListener('click', () => {
    bloco.replaceChildren(...conteudoOriginal);
    bloco.querySelector('button').focus();
  });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    aviso.textContent = '';
    mostrarErroCampo(campoNota, nota.erro, '');
    mostrarErroCampo(campoComentario, comentario.erro, '');

    const textoComentario = campoComentario.value.trim();
    if (!textoComentario) {
      mostrarErroCampo(campoComentario, comentario.erro, 'Escreva um comentário');
      campoComentario.focus();
      return;
    }

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = 'Salvando...';
    try {
      const resposta = await fetch(`/api/avaliacoes/${encodeURIComponent(avaliacao.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nota: Number(campoNota.value), comentario: textoComentario }),
      });
      if (resposta.status === 401) {
        irParaLogin();
        return;
      }
      const dados = await resposta.json().catch(() => ({}));
      if (resposta.status === 400) {
        const campos = dados.campos || {};
        mostrarErroCampo(campoNota, nota.erro, campos.nota);
        mostrarErroCampo(campoComentario, comentario.erro, campos.comentario);
        (campos.nota ? campoNota : campoComentario).focus();
        return;
      }
      if (resposta.status === 403 || resposta.status === 404) {
        await carregarDetalhes();
        avisarNasAvaliacoes(dados.erro || 'Não foi possível editar a avaliação.');
        return;
      }
      if (!resposta.ok) {
        throw new Error(`Resposta ${resposta.status}`);
      }
      await carregarDetalhes();
      avisarNasAvaliacoes('Avaliação atualizada.');
    } catch (_) {
      // Falha de rede: o formulário fica aberto, com o que foi digitado, para tentar de novo.
      aviso.textContent = 'Não foi possível salvar. Tente novamente.';
    } finally {
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar';
    }
  });
}

async function removerAvaliacao(avaliacao) {
  if (!window.confirm('Deseja remover sua avaliação? Essa ação não pode ser desfeita.')) {
    return;
  }
  avisarNasAvaliacoes('');
  try {
    const resposta = await fetch(`/api/avaliacoes/${encodeURIComponent(avaliacao.id)}`, {
      method: 'DELETE',
    });
    if (resposta.status === 401) {
      irParaLogin();
      return;
    }
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok && resposta.status !== 403 && resposta.status !== 404) {
      throw new Error(`Resposta ${resposta.status}`);
    }
    await carregarDetalhes();
    avisarNasAvaliacoes(resposta.ok ? 'Avaliação removida.' : dados.erro || 'Não foi possível remover.');
  } catch (_) {
    avisarNasAvaliacoes('Não foi possível remover a avaliação. Tente novamente.');
  }
}

function criarAvaliacao(avaliacao) {
  const bloco = criarElemento('article', undefined, 'avaliacao');
  bloco.appendChild(criarElemento('p', `Nota: ${avaliacao.nota} de 5`, 'avaliacao-nota'));
  bloco.appendChild(criarElemento('p', `"${avaliacao.comentario}"`, 'avaliacao-comentario'));
  bloco.appendChild(
    criarElemento('p', `— Por ${avaliacao.autor} em ${formatarData(avaliacao.data)}`, 'avaliacao-autor')
  );

  // RF10: só o dono vê os botões. O servidor confere de novo no PUT/DELETE (403).
  if (avaliacao.pode_editar === true) {
    const acoes = criarElemento('div', undefined, 'avaliacao-acoes');
    const editar = criarBotao('Editar', 'Editar sua avaliação');
    const remover = criarBotao('Remover', 'Remover sua avaliação', 'botao-secundario');
    editar.addEventListener('click', () => abrirEdicao(bloco, avaliacao));
    remover.addEventListener('click', () => removerAvaliacao(avaliacao));
    acoes.append(editar, remover);
    bloco.appendChild(acoes);
  }
  return bloco;
}

function preencherDetalhes(estabelecimento) {
  document.title = `${estabelecimento.nome} - Guia Gastronômico de São Luís`;
  document.getElementById('nome').textContent = estabelecimento.nome;
  document.getElementById('categoria').textContent = estabelecimento.categoria;
  document.getElementById('endereco').textContent = estabelecimento.endereco;
  document.getElementById('horario').textContent = estabelecimento.horario;
  document.getElementById('faixa-preco').textContent = formatarFaixaPreco(estabelecimento.faixa_preco);
  document.getElementById('descricao').textContent = estabelecimento.descricao || 'Sem descrição.';
  document.getElementById('nota-media').textContent = formatarNota(
    estabelecimento.media,
    estabelecimento.total_avaliacoes
  );
  document.getElementById('link-avaliar').href = `avaliar.html?id=${estabelecimento.id}`;
  // RF13: o endereço vai como parâmetro de busca do Google Maps (codificado, nunca montado em HTML).
  document.getElementById('link-mapa').href =
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(estabelecimento.endereco)}`;

  listaAvaliacoes.replaceChildren(...estabelecimento.avaliacoes.map(criarAvaliacao));

  areaMensagem.textContent = '';
  areaDetalhes.hidden = false;
}

async function carregarDetalhes() {
  if (!idDoEstabelecimento) {
    mostrarMensagem('Estabelecimento não encontrado');
    return;
  }

  try {
    const resposta = await fetch(`/api/estabelecimentos/${encodeURIComponent(idDoEstabelecimento)}`);
    if (resposta.status === 404) {
      mostrarMensagem('Estabelecimento não encontrado');
      return;
    }
    if (!resposta.ok) {
      throw new Error(`Resposta ${resposta.status}`);
    }
    preencherDetalhes(await resposta.json());
  } catch (erro) {
    mostrarMensagem('Não foi possível carregar o estabelecimento. Tente novamente.');
  }
}

carregarDetalhes();

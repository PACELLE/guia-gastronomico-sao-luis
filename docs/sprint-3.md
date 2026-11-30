# Relatório da Sprint 3 (S3)

Guia Gastronômico de São Luís · DSW (EECP0036) · Turma 24N12 · 2026.2

**Link do repositório:** https://github.com/PACELLE/guia-gastronomico-sao-luis · **Link funcionando (se houver):** nenhum (o sistema roda localmente) · **Commit ou tag desta entrega:** 9603e46

**Integrantes:** João Gabriel de Oliveira Lopes · Pacelle Henrique Parnaíba Sobral · Pedro Augusto Sousa Noleto · Rhaynon Carvalho Soares · Tereza Clarice da Silva Rocha · Victor Eduard Rodrigues Cabral

## 1. Planejado e feito

| RF | Descrição curta | Prioridade | Planejado (PRD v2) | Feito por | Feito? |
|---|---|---|---|---|---|
| RF05 | criar conta | essencial | Pedro Augusto e Tereza Clarice | Tereza Clarice (rota, model e validações) e Pedro Augusto (tela e erros por campo) | sim |
| RF06 | entrar com e-mail e senha | essencial | João Gabriel e Pacelle Henrique | João Gabriel (login, sessão, bcrypt e testes) e Pacelle Henrique (tela e sessão no cabeçalho) | sim |
| RF07 | avaliar com nota e comentário | essencial | Victor Cabral e Rhaynon Carvalho | Victor Cabral (rota, model, tela e testes) e Rhaynon Carvalho (integração dos ramos, testes no navegador e relatório) | sim |
| RF12 | sair da conta (logout) | importante | entrega final | João Gabriel e Pacelle Henrique, junto com o RF06 | adiantado: sim (não entra na conta) |

**Conta da meta:** essenciais funcionando no código enviado = RF01, RF02 e RF04 (da S2) + RF05, RF06 e RF07 (desta sprint) = **6 de 8 = 75%**. Mínimo da S3: 60% de 8 = 4,8, arredondado para cima = **5**. Cada RF da conta passou no próprio critério de aceite do PRD v2.

## 2. Roteiro de teste

| RF | Passos | Resultado esperado | Resultado obtido |
|---|---|---|---|
| RF05 | Cadastrar com senha "sol12" (5 caracteres) | "A senha precisa ter pelo menos 6 caracteres"; nada é criado | ok |
| RF05 | Cadastrar Marina Costa, marina@exemplo.com, senha "sol12345" repetida | Conta criada; tela de login com "Conta criada. Faça login." | ok |
| RF05 | Cadastrar de novo o mesmo e-mail | "E-mail já cadastrado" ao lado do campo; nada é criado | ok |
| RF06 | Entrar com marina@exemplo.com e senha errada | "E-mail ou senha incorretos"; continua sem login | ok |
| RF06 | Entrar com a senha certa | Página inicial com "Olá, Marina" no topo | ok |
| RF06/RF12 | Clicar em "Sair" | Volta ao início; o topo mostra "Entrar" e a sessão é encerrada | ok |
| RF07 | Sem login, clicar em "Avaliar" na Casa do Cuxá; depois entrar | Vai para o login e, depois de entrar, volta para a avaliação da Casa do Cuxá | ok |
| RF07 | Logada, enviar a avaliação da Peixaria sem escolher a nota | "Escolha uma nota de 1 a 5"; nada é salvo | ok |
| RF07 | Nota 4 com o comentário "Peixe frito excelente e atendimento rápido." | Volta aos detalhes; a avaliação aparece com nota, primeiro nome e data; média "4,0 (1 avaliação)" | ok |
| RF07 | Avaliar de novo a Peixaria | "Você já avaliou este estabelecimento." | ok |
| S2 | Lista, busca "cuxá" e estabelecimento de id 999 | 3 cartões; só "Casa do Cuxá"; "Estabelecimento não encontrado" | ok |
| Testes | `node --test tests/` e o teste do RF06 com PostgreSQL real | Todos passam | 11 de 11 |

Feito em 29/11/2026 no Chrome, com Node.js 26 e PostgreSQL 17 locais e o banco recriado por `npm run db:criar`; nenhum erro de JavaScript no console nem no servidor. O roteiro foi feito no commit `a927012`; o `9603e46` só muda o estilo do botão "Sair" e foi conferido de novo (logout, foco pelo teclado, 360 e 1280 px). As capturas de cada tela estão no PDF da entrega ([docs/entregas/S3-relatorio.pdf](entregas/S3-relatorio.pdf)).

## 3. O que a equipe aprendeu

O RF05 e o RF06, feitos em ramos separados, criaram o mesmo arquivo `src/models/usuarios.js` e geraram conflito; juntamos as funções num só arquivo. Para a entrega final, combinamos antes quem cria cada arquivo e abrimos o pull request logo que o RF fica pronto. Ficam para a entrega final o RF08 e o RF10 (essenciais). Na revisão final da sprint, o botão "Sair" ganhou estilo próprio (commit 9603e46).

## 4. Uso de IA

| Ferramenta | O que foi pedido | O que a equipe conferiu ou mudou |
|---|---|---|
| Codex (OpenAI) | Revisão do back-end do RF06 (login, sessão e criação de administrador), como registrado em `docs/rf06.md` | Testes automatizados do login, inclusive com PostgreSQL real, e teste do fluxo no navegador |
| Claude (Anthropic) | Juntar ao `main` os ramos do RF05 e do RF07 (resolvendo o conflito em `usuarios.js` e `server.js`), rodar os testes, testar os RFs no navegador, tirar as capturas e redigir este relatório | A equipe conferiu o código juntado, os resultados do roteiro e o texto do relatório |

RF05 e RF07 foram escritos pelos integrantes sem uso de IA.

# Guia Gastronômico de São Luís

Guia web de restaurantes de São Luís: lista os estabelecimentos com endereço, horário, faixa de preço e categoria, permite buscar e filtrar, e mostra a nota média dada pelos usuários.

Projeto da disciplina **Desenvolvimento de Sistemas Web (EECP0036)**, UFMA, turma 24N12, 2026.2.

## O que cada entrega trouxe

| Entrega | O que tem |
|---|---|
| PRD v1 e v2 | Requisitos, histórias, fluxos, dados, arquitetura, plano de sprints e riscos em [docs/PRD.md](docs/PRD.md) |
| S1 · protótipo | 5 telas em HTML e CSS, sem JavaScript, com dados de exemplo fixos (commit `b4f0828`) |
| **S2 · sprint 2** | Servidor Express, banco PostgreSQL com dados de exemplo e os RFs essenciais **RF01, RF02 e RF04** funcionando. O filtro por categoria (RF03, importante) também já funciona. Relatório em [docs/sprint-2.md](docs/sprint-2.md) |
| **S3 · sprint 3** | Cadastro (**RF05**), login e sessão (**RF06**) e avaliação (**RF07**) funcionando, além do logout (RF12, importante). São 6 de 8 RFs essenciais (mínimo da S3: 5). Relatório em [docs/sprint-3.md](docs/sprint-3.md) |
| **Entrega final · v1.0** | Os 8 RFs essenciais funcionando, com a área do administrador (**RF08**) e editar ou remover a própria avaliação (**RF10**). Também os importantes RF03, RF09, RF11 e RF12 e os desejáveis RF13 (ver no mapa) e RF14 (ordenar por nota). Marcada com a tag `v1.0`. Relatório com capturas e o PRD final em [docs/entregas/final-relatorio.pdf](docs/entregas/final-relatorio.pdf) |

Os 14 RFs do [PRD](docs/PRD.md) estão implementados. O PRD final, com o histórico de mudanças, está em [docs/PRD.md](docs/PRD.md). Os PDFs enviados em cada entrega ficam em `docs/entregas/`.

## Tecnologias

- Front-end: HTML5, CSS3 e JavaScript puro, sem frameworks.
- Back-end: Node.js com Express (monolito: um servidor entrega as páginas e responde à API).
- Banco de dados: PostgreSQL, com a biblioteca `pg`.
- Decisão e justificativa: seção 9 do [PRD](docs/PRD.md).

## Como rodar

### Pré-requisitos
- [Node.js](https://nodejs.org) versão 20 ou mais nova (LTS).
- [PostgreSQL](https://www.postgresql.org/download/) (testado com a versão 17). O instalador inclui o pgAdmin, uma interface gráfica para ver as tabelas.

### Passo a passo

1. Baixe o projeto e entre na pasta:
   ```
   git clone https://github.com/PACELLE/guia-gastronomico-sao-luis
   cd guia-gastronomico-sao-luis
   ```
2. Instale as dependências:
   ```
   npm install
   ```
3. Crie o banco `guia_gastronomico` (pelo pgAdmin, ou pelo `psql`):
   ```
   psql -U postgres -c "CREATE DATABASE guia_gastronomico;"
   ```
4. Copie o arquivo de configuração e preencha com a sua senha do PostgreSQL:
   ```
   copy .env.exemplo .env
   ```
   No `.env`, ajuste a linha `DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/guia_gastronomico` e troque `SESSION_SECRET` por uma chave aleatória própria (o servidor não liga sem ela). Para gerar uma:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
5. Crie as tabelas e carregue os dados de exemplo:
   ```
   npm run db:criar
   ```
   O resultado esperado é `usuarios: 4, categorias: 2, estabelecimentos: 3, avaliacoes: 4`. **Atenção:** esse comando apaga e recria as tabelas.
6. Ligue o servidor:
   ```
   npm run dev
   ```
7. Abra **http://localhost:3000** no navegador.

### Testes automatizados
```
node --test "tests/*.test.js"
```
O teste do login com o banco real é opcional e usa um banco separado, `guia_rf06_test`; veja [docs/rf06.md](docs/rf06.md).
O RF10 também possui testes com PostgreSQL real. Para rodar a suíte completa com banco,
use execução sequencial (`--test-concurrency=1`); instruções em [docs/rf10.md](docs/rf10.md).

### Para testar o login
Crie uma conta pela tela de cadastro (http://localhost:3000/cadastro.html). Os usuários do `db/seed.sql` existem só para as avaliações de exemplo e não conseguem entrar.

### Para testar a área do administrador
O cadastro cria só usuários comuns. Para ter um administrador, preencha no `.env` as linhas `ADMIN_EMAIL`, `ADMIN_SENHA` (mínimo 6 caracteres) e `ADMIN_NOME` e rode:
```
node db/criar-admin.js
```
Use um e-mail que ainda não exista: `admin@exemplo.com` já está nos dados de exemplo e o script recusa e-mails repetidos. Depois, entre pelo login e abra http://localhost:3000/admin.html (o link "Área do administrador" aparece no topo para quem é administrador).

### Se o `npm` for bloqueado no PowerShell
Em alguns computadores com Windows aparece "a execução de scripts foi desabilitada neste sistema". Use `npm.cmd` no lugar de `npm` (por exemplo, `npm.cmd install` e `npm.cmd run dev`). Não é preciso mudar nenhuma configuração do sistema.

### Para parar o servidor
`Ctrl + C` no terminal. Se o Windows perguntar "Deseja finalizar o arquivo em lotes (S/N)?", responda `S`.

## Telas

| Tela | Arquivo | RFs | Situação na versão final |
|---|---|---|---|
| Página inicial (lista, busca, filtro e ordenação) | `public/index.html` | RF01, RF02, RF03, RF09, RF11, RF12, RF14 | Funcionando; o topo mostra "Olá, nome" e "Sair" para quem está logado; "Ordenar por: Melhor avaliados" põe a maior nota primeiro |
| Detalhes do estabelecimento | `public/estabelecimentos.html?id=1` | RF04, RF10, RF11, RF13 | Funcionando: nota média, avaliações, "Ver no mapa" (Google Maps em nova aba) e, na própria avaliação, "Editar" e "Remover" |
| Login | `public/login.html` | RF06 | Funcionando (`public/js/login.js`) |
| Cadastro | `public/cadastro.html` | RF05 | Funcionando (`public/js/cadastro.js`) |
| Avaliar | `public/avaliar.html?id=1` | RF07 | Funcionando (`public/js/avaliar.js`); exige login |
| Área do administrador | `public/admin.html` | RF08, RF09 | Estabelecimentos (`public/js/admin.js`) e categorias (`public/js/admin-categorias.js`). Visitante sem login vai para o login; usuário comum vê "Acesso negado" (RNF03) |

## API

| Método e caminho | O que faz |
|---|---|
| `GET /api/estabelecimentos?busca=&categoria=` | Lista os estabelecimentos, com busca por parte do nome (sem diferenciar maiúsculas e minúsculas) e filtro por categoria. Devolve nome, categoria, nota média e total de avaliações |
| `GET /api/estabelecimentos/:id` | Detalhes de um estabelecimento e suas avaliações. Id inexistente responde `404` com "Estabelecimento não encontrado" |
| `POST /api/usuarios` | Cria uma conta (RF05) com `nome`, `email`, `senha` e `confirmarSenha`. Sucesso: `201` "Conta criada. Faça login.". E-mail repetido: `409` "E-mail já cadastrado". Dados inválidos (senha com menos de 6 caracteres, senhas diferentes...): `400` com a mensagem de cada campo. A senha é guardada só como hash bcrypt (custo 10) |
| `POST /api/auth/login` | Entra com `email` e `senha` (RF06). Sucesso: `200` com o usuário e cookie de sessão HttpOnly. Erro: `401` "E-mail ou senha incorretos" |
| `GET /api/auth/sessao` | Devolve o usuário logado ou `null` |
| `POST /api/auth/logout` | Encerra a sessão (RF12) |
| `PUT /api/avaliacoes/:id` · `DELETE /api/avaliacoes/:id` | Edita nota/comentário ou exclui a própria avaliação (RF10). Sem login: `401`; avaliação alheia: `403`; inexistente: `404`; dados inválidos: `400` com `campos`. Nos detalhes, `pode_editar` informa quais avaliações pertencem à sessão. Contrato em [docs/rf10.md](docs/rf10.md) |
| `POST /api/estabelecimentos/:id/avaliacoes` | Cria uma avaliação (RF07) com `nota` (1 a 5) e `comentario`. Sem login: `401`. Nota ou comentário inválidos: `400`. Segunda avaliação do mesmo lugar: `409` "Você já avaliou este estabelecimento." |
| `POST /api/estabelecimentos` · `PUT /api/estabelecimentos/:id` · `DELETE /api/estabelecimentos/:id` | Cadastra, edita e exclui estabelecimentos (RF08), só administrador. Sem login: `401`; usuário comum: `403` "Acesso negado". Nome, `categoria_id`, endereço, horário e `faixa_preco` (`$`, `$$` ou `$$$`) são obrigatórios: faltando algum, `400` com `erro` (a primeira mensagem, por exemplo "Informe o endereço") e `erros` (uma mensagem por campo). Excluir apaga junto as avaliações do estabelecimento |
| `GET /api/categorias` | Lista as categorias com `total_estabelecimentos` (RF09). Aberta a todos |
| `POST /api/categorias` · `PUT /api/categorias/:id` · `DELETE /api/categorias/:id` | Cria, renomeia e exclui categorias (RF09), só administrador. Nome vazio: `400`; nome repetido (sem diferenciar maiúsculas): `409` "Categoria já cadastrada"; excluir categoria com estabelecimentos: `409` "Categoria em uso" e nada é excluído |
| `GET /api/saude` | Teste rápido: confirma que o servidor está no ar |

## Estrutura de pastas

```
public/        páginas HTML, CSS e JavaScript do navegador
  js/          lista.js (RF01-03, RF14), detalhes.js (RF04, RF10, RF11, RF13), cadastro.js (RF05), login.js e sessao.js (RF06, RF12), avaliar.js (RF07), admin.js e admin-categorias.js (RF08, RF09), formatar.js
src/
  server.js    servidor Express
  db.js        conexão com o PostgreSQL
  routes/      rotas da API
  models/      consultas ao banco
  middleware/  auth.js: exigirAdmin, usado pelas rotas de gerenciamento (RNF03)
db/
  schema.sql   cria as 4 tabelas
  seed.sql     dados de exemplo (fictícios)
  criar.js     roda os dois arquivos acima (npm run db:criar)
  criar-admin.js  cria uma conta de administrador a partir do .env
tests/         testes automatizados (node --test "tests/*.test.js")
docs/          PRD, relatórios das sprints e diagramas
```

## Onde ficam os dados

Os dados ficam no **PostgreSQL**, em 4 tabelas: `usuarios`, `categorias`, `estabelecimentos` e `avaliacoes`. O navegador não guarda dados do sistema. Os restaurantes, endereços e avaliações do `db/seed.sql` são **fictícios**, criados para os testes.

As regras do PRD são garantidas pelo próprio banco: nota de 1 a 5, e-mail único, uma avaliação por usuário em cada estabelecimento e categoria em uso que não pode ser excluída.

## Segurança

- O arquivo `.env` (senha do banco e chave de sessão) **não vai para o GitHub**. O repositório guarda só o `.env.exemplo`, sem valores reais.
- Todo texto vindo do servidor é exibido com `textContent`, nunca com `innerHTML`.
- As consultas ao banco usam parâmetros, sem montar SQL com texto digitado.

## Equipe

| Integrante | Papel |
|---|---|
| João Gabriel de Oliveira Lopes | Back-end e banco de dados |
| Pacelle Henrique Parnaíba Sobral | Repositório e front-end |
| Pedro Augusto Sousa Noleto | Back-end e banco de dados |
| Rhaynon Carvalho Soares | Documentação, relatórios e entregas |
| Tereza Clarice da Silva Rocha | Back-end e banco de dados |
| Victor Eduard Rodrigues Cabral | Front-end e CSS |

Responsáveis por cada RF: veja o plano de sprints na seção 10 do [PRD](docs/PRD.md).

## Como a equipe trabalha

`git pull` antes de começar, um ramo por RF (por exemplo `rf02-busca`), commits pequenos com mensagem clara e pull request revisado por um colega.

## Uso de IA

- **Claude (Anthropic)** foi usado no PRD v2 (rascunho), no relatório e nas correções de acessibilidade da S1.
- **Claude (Anthropic)**, na S2: escreveu o servidor Express, o script do banco (`schema.sql`, `seed.sql`), as rotas da API e o JavaScript das telas de RF01, RF02 e RF04.
- Na S3: **Codex (OpenAI)** revisou o back-end do RF06 (veja [docs/rf06.md](docs/rf06.md)); **Claude (Anthropic)** juntou ao `main` os ramos do RF05 e do RF07, resolvendo o conflito em `src/models/usuarios.js` e `src/server.js`, rodou os testes, testou os RFs no navegador e redigiu o relatório. RF05 e RF07 foram escritos pelos integrantes sem IA.
- Na entrega final: **Codex (OpenAI)** auxiliou o RF10 (veja [docs/rf10.md](docs/rf10.md)); RF08, RF09, RF11 e RF12 foram escritos pelos integrantes sem IA. **Claude (Anthropic)** fez correção de erros e melhorias no código (redirecionamento do visitante na área do admin, erros ao lado dos campos e faixa de preço em lista no formulário do admin, textos em português do Brasil), implementou o RF13 e o RF14, rodou os testes e redigiu o PRD final, este README e o relatório.
- A equipe executou o sistema, testou cada RF pelo critério de aceite do PRD, conferiu os dados e as regras no pgAdmin e tirou os prints do relatório. Cada integrante explica no pitch a parte em que trabalhou.

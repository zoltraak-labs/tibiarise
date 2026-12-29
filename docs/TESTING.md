# Como os testes funcionam

Este documento descreve a estratégia de testes do tibiarise, como executar cada suíte e como adicionar cobertura sem acoplar os testes ao Next.js ou a um banco de produção.

## Visão geral

O monorepo usa o runner nativo [`node:test`](https://nodejs.org/api/test.html), TypeScript executado por `tsx`, NPM Workspaces e Turborepo.

Há duas categorias de teste:

- **Testes rápidos:** regras de domínio e contratos HTTP com dependências controladas. Não exigem serviços externos.
- **Testes de integração:** usam Prisma e PostgreSQL real para verificar migrations, constraints, relações e transações.

Os arquivos seguem estas convenções:

| Categoria | Nome do arquivo | Comando |
| --- | --- | --- |
| Rápido | `*.test.ts` | `npm test` |
| Integração | `*.integration.test.ts` | `npm run test:integration` |

## Comandos

Execute os comandos na raiz do repositório:

```bash
# Todos os testes rápidos do shared, cron e web
npm test

# Somente um workspace
npm test --workspace=@tibiarise/web
npm test --workspace=@tibiarise/shared
npm test --workspace=@tibiarise/cron

# Contrato HTTP de SEO/AEO (gera o build e sobe next start em porta isolada)
npm run test:seo

# Valida somente a matriz de renderização do build existente
npm run test:rendering

# Integração Prisma/PostgreSQL
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/tibiarise_test \
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/tibiarise_test \
npm run test:integration

# Mesmo gate usado pelo CI
npm run test:ci
```

`npm test` é o feedback rápido para desenvolvimento. `test:ci` pressupõe que o banco de teste existe, recebeu as migrations e que `TEST_DATABASE_URL` está definido.

`npm run test:seo` valida o HTML inicial e a metadata de rotas representativas
contra o servidor Next.js de produção. A suíte usa fixtures reservadas, aponta
dependências externas para endpoints locais indisponíveis e não requer dados de
desenvolvimento nem acesso à rede durante as requisições do contrato.

### Contrato de renderização pública

O build deve pré-renderizar, em inglês, português e espanhol, a homepage, páginas
institucionais, listagem de ferramentas e ferramentas estáveis. O Boss Timers está
desligado (`apps/web/src/domains/boss-room/flag.ts`) e redireciona para a listagem.
A homepage usa ISR com revalidação a cada 10 minutos; as
demais páginas estáveis são SSG sem expiração automática.

Character Profile, ranking por mundo, Public Party, salas do Boss Timers e
validação interna de observabilidade permanecem renderizadas por request. Seus
dados têm políticas próprias: character usa cache de 5 minutos, ranking usa 10
minutos e party usa 5 minutos; salas e observabilidade são sempre dinâmicas.
`npm run test:rendering` lê o manifest real do Next.js e falha
se uma rota estável deixar de ser pré-renderizada ou se uma família dinâmica for
materializada indevidamente.

## Ambiente Docker local

O `compose.yml` fornece um ambiente local completo com Node 20, PostgreSQL 17, migrations e o app web. Apenas Docker com Compose é necessário no host.

```bash
# Sobe PostgreSQL, aplica migrations e inicia o web em http://localhost:3000
npm run docker:up

# Em outro terminal, executa as integrações no mesmo banco
npm run docker:test:integration

# Para os containers sem apagar dados
npm run docker:down

# Para containers e apaga completamente o banco local
npm run docker:reset
```

O PostgreSQL fica disponível no host em `localhost:5433`, evitando conflito com uma instalação local na porta padrão. Use `POSTGRES_PORT` ou `WEB_PORT` para trocar as portas:

```bash
POSTGRES_PORT=5544 WEB_PORT=3100 npm run docker:up
```

O serviço `migrate` sempre termina antes do web ou dos testes iniciarem. O volume `postgres-data` preserva os dados entre execuções. Após alterar o schema ou adicionar uma migration, reinicie o ambiente; para validar todas as migrations desde um banco vazio, execute `npm run docker:reset` antes de subir novamente.

As pastas do web, shared e database são montadas no container para desenvolvimento. Alterações nesses diretórios são observadas pelo servidor Next.js. Mudanças em dependências exigem reconstruir a imagem com `npm run docker:up`.

Serviços opcionais podem ser iniciados diretamente:

```bash
# Executa também o cron em modo de desenvolvimento
docker compose --profile cron up --build

# Inspeciona o banco pelo psql dentro do container
docker compose exec postgres psql -U postgres -d tibiarise_test
```

## Organização dos testes

### Regras de domínio

Coloque regras determinísticas próximas ao domínio correspondente e teste entradas, saídas e casos de borda diretamente. Prefira relógio, aleatoriedade e I/O recebidos como argumentos quando afetarem o resultado.

```ts
import assert from "node:assert/strict";
import test from "node:test";

test("descreve o comportamento observável", () => {
  assert.equal(calculate(input), expected);
});
```

Evite testar detalhes internos que possam mudar sem alterar o comportamento. Fixtures de regressão são adequados quando representam uma regra de negócio conhecida.

### Route Handlers do Next.js

Um arquivo `route.ts` só pode exportar verbos e configurações reconhecidos pelo App Router. Helpers exportados nesse arquivo causam erro nos tipos gerados pelo Next.js.

Por isso, handlers testáveis ficam em um módulo irmão:

```text
api/example/
├── handler.ts       # factory, dependências e implementação
├── route.ts         # exporta somente GET/POST/etc.
└── route.test.ts    # testa a factory
```

O `handler.ts` recebe dependências externas — Prisma, autenticação, `fetch`, relógio, UUID ou broadcast — e cria o handler. O export de produção injeta as implementações reais; o teste injeta doubles pequenos e observa status, JSON e chamadas importantes.

```ts
// route.ts
export { POST } from "./handler";

// route.test.ts
const post = createPost({
  db: fakeDatabase,
  now: () => fixedDate,
});
```

Para cada endpoint crítico, cubra pelo menos:

- payload inválido;
- `401` quando não autenticado;
- `403` quando autenticado sem permissão;
- `404` para recurso inexistente;
- resposta e persistência do caminho de sucesso;
- tradução segura de falhas externas para `5xx`.

Não faça chamadas reais à TibiaData, autenticação ou SSE nos testes rápidos. Injete essas dependências.

### Integração Prisma

Testes de integração ficam em `packages/database/src` e usam o Prisma Client real. Eles devem validar comportamento que mocks não comprovam: índices únicos, cascatas, transactions, tipos PostgreSQL e migrations.

Regras obrigatórias:

- Use somente `TEST_DATABASE_URL` apontando para um database cujo nome contenha `test`.
- Nunca reutilize o banco de desenvolvimento ou produção.
- Gere nomes, emails e IDs únicos para permitir execuções repetidas.
- Remova os registros criados em `finally`, mesmo quando uma asserção falhar.
- Não dependa da ordem de execução ou de dados previamente existentes.
- Desconecte o Prisma ao terminar.

Os arquivos compartilham um único PostgreSQL. O runner os executa no mesmo processo, um a um (`--test-isolation=none`) e o Turbo um workspace por vez, para que um teste que conta o banco inteiro ou altera um índice não veja o efeito de outro. A suíte rápida (sufixo `.test.ts`) não inclui `*.integration.test.ts`.

Sem `TEST_DATABASE_URL`, os testes de integração são marcados como `SKIP` localmente. No CI a variável é sempre configurada, portanto todos devem executar.

Para preparar um banco local vazio:

```bash
export TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/tibiarise_test
export DATABASE_URL="$TEST_DATABASE_URL"
npm run db:generate
npm run db:migrate
npm run test:integration
```

## CI e gate de qualidade

O workflow `.github/workflows/quality.yml` roda em pull requests e pushes para `main`:

1. Instala Node 20 e dependências com `npm ci`.
2. Sobe PostgreSQL 17 com o database `tibiarise_test`.
3. Gera o Prisma Client e aplica todas as migrations a partir de um banco vazio.
4. Executa testes rápidos e de integração com `npm run test:ci`.
5. Executa o build completo do monorepo.

Qualquer falha interrompe o job. Não há threshold de cobertura nesta fase; o gate protege cenários críticos e a capacidade de reconstruir o banco do zero.

## Checklist para novos ajustes

Ao alterar uma regra ou corrigir um bug:

1. Escolha o nível mais baixo que reproduz o comportamento: domínio, contrato HTTP ou banco.
2. Escreva um teste que falharia antes da correção.
3. Mantenha testes rápidos independentes de rede, horário real e aleatoriedade.
4. Use integração somente quando o comportamento depender realmente do PostgreSQL/Prisma.
5. Execute o teste do workspace durante o desenvolvimento.
6. Antes de entregar, execute `npm test`, `npm run test:integration` quando houver banco local e `npm run build`.

Ao criar um workspace novo, adicione seu script `test` e/ou `test:integration` ao `package.json`; o Turbo o descobrirá automaticamente.

## Problemas comuns

- **O teste web não foi encontrado:** confirme o sufixo `*.test.ts` e que o arquivo está dentro de `apps/web/src`.
- **Next.js reclama de export inválido em `route.ts`:** mova factories e helpers para `handler.ts`; deixe em `route.ts` apenas exports permitidos.
- **Integração aparece como SKIP:** configure `TEST_DATABASE_URL` e `DATABASE_URL` para o banco de teste.
- **A proteção recusa a URL:** o nome do database precisa conter `test`.
- **Build falha ao baixar Google Fonts:** o ambiente precisa de acesso a `fonts.googleapis.com`; isso não é falha da suíte.
- **Turbo reaproveita resultado inesperado:** `test:integration` nunca usa cache; para a suíte rápida, use `npx turbo run test --force` quando precisar ignorar o cache.

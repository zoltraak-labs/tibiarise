# TibiaRise Monorepo

Este é um monorepo gerenciado com [Turborepo](https://turbo.build/) e NPM Workspaces.

## Estrutura

```
tibiarise/
├── apps/
│   ├── web/          # Frontend Next.js (Vercel)
│   └── cron/         # Cron Service (Coolify/VPS)
├── packages/
│   ├── database/     # Prisma client compartilhado
│   └── shared/       # Types e utils compartilhados
├── turbo.json        # Configuração Turborepo
└── package.json      # Root com NPM workspaces
```

## Primeiros Passos

```bash
# Instalar dependências (na raiz do monorepo)
npm install

# Gerar Prisma Client
npm run db:generate

# Rodar todos os apps em dev
npm run dev

# Rodar apenas o web
npm run dev:web

# Rodar apenas o cron
npm run dev:cron
```

## Scripts Disponíveis

| Script                | Descrição                      |
| --------------------- | ------------------------------ |
| `npm run dev`         | Roda todos os apps em modo dev |
| `npm run build`       | Build de todos os apps         |
| `npm test`            | Roda todos os testes rápidos   |
| `npm run test:integration` | Roda integrações com PostgreSQL |
| `npm run test:ci`     | Roda o gate completo de testes |
| `npm run lint`        | Valida lint e formatação com Biome |
| `npm run lint:fix`    | Corrige lint, imports e formatação |
| `npm run docker:up`   | Sobe web e PostgreSQL localmente |
| `npm run docker:test:integration` | Roda integrações dentro do Docker |
| `npm run docker:down` | Para o ambiente Docker local |
| `npm run docker:reset` | Para e apaga o banco Docker local |
| `npm run dev:web`     | Dev apenas do app web          |
| `npm run dev:cron`    | Dev apenas do cron             |
| `npm run db:generate` | Gera Prisma Client             |
| `npm run db:migrate`  | Executa migrations             |
| `npm run db:push`     | Push do schema para o banco    |

## Apps

### @tibiarise/web

Frontend Next.js 15 com:

- App Router
- next-intl (i18n)
- next-auth (autenticação)
- shadcn/ui (componentes)
- React Query (data fetching)

### @tibiarise/cron

Serviço de cron jobs para:

- Seed de experiência dos jogadores (`seed`)
- Limpeza de dados antigos (`cleanup`)
- Junção de personagens renomeados (`renames`)

## Packages

### @tibiarise/database

Prisma Client singleton compartilhado entre apps.

### @tibiarise/shared

Types e utils compartilhados:

- Models TypeScript
- Funções utilitárias (formatação, cálculos)

## Deploy

Veja [DEPLOY.md](./DEPLOY.md) para instruções detalhadas de deploy.

## Testes

Veja [TESTING.md](./docs/TESTING.md) para arquitetura, comandos, integração com PostgreSQL e orientações para adicionar novos testes.

## Licença

[AGPL-3.0](./LICENSE). Quem rodar uma versão modificada do TibiaRise como serviço precisa publicar o código dessa versão.

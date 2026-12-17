# Guia de Deploy - TibiaRise Monorepo

Este guia detalha como fazer deploy dos apps do monorepo TibiaRise.

## Arquitetura de Deploy

```
┌─────────────────────────────────────────────────────────────┐
│                        TibiaRise                            │
├────────────────────────┬────────────────────────────────────┤
│        Vercel          │           VPS + Coolify            │
│    (@tibiarise/web)    │        (@tibiarise/cron)           │
│                        │                                    │
│  • Frontend Next.js    │  • Cron Jobs                       │
│  • API Routes          │  • Seed Experience                 │
│  • SSR/ISR             │  • Cleanup                         │
│  • Edge Functions      │  • Deduplication                   │
└────────────────────────┴────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │   PostgreSQL    │
                    │   (Supabase/    │
                    │    Neon/RDS)    │
                    └─────────────────┘
```

---

## 1. Deploy do Web App (Vercel)

### 1.1 Configuração Inicial no Vercel

1. **Conectar Repositório**
   - Acesse [vercel.com](https://vercel.com)
   - Importe o repositório do GitHub
   - Selecione a pasta raiz do monorepo

2. **Configurar Root Directory**

   ```
   Root Directory: apps/web
   ```

3. **Configurar Build Settings**

   ```
   Framework Preset: Next.js
   Build Command: cd ../.. && npm run build --filter=@tibiarise/web
   Output Directory: .next
   Install Command: cd ../.. && npm install
   ```

   **OU** use estas configurações simplificadas:

   ```
   Root Directory: (deixe vazio - raiz do monorepo)
   Build Command: npm run build --filter=@tibiarise/web
   Output Directory: apps/web/.next
   ```

4. **Environment Variables**
   ```env
   DATABASE_URL=postgresql://user:password@host:5432/tibiarise
   NEXTAUTH_URL=https://seu-dominio.vercel.app
   NEXTAUTH_SECRET=sua-secret-key
   GOOGLE_CLIENT_ID=seu-google-client-id
   GOOGLE_CLIENT_SECRET=seu-google-client-secret
   ```

### 1.2 Configuração do vercel.json (opcional)

Se preferir, crie um `vercel.json` na raiz do monorepo:

```json
{
  "buildCommand": "npm run build --filter=@tibiarise/web",
  "installCommand": "npm install",
  "framework": "nextjs",
  "outputDirectory": "apps/web/.next"
}
```

### 1.3 Deploy Automático

Após configurar, cada push para a branch `main` irá:

1. Instalar dependências do monorepo
2. Gerar Prisma Client
3. Buildar apenas o app `@tibiarise/web`
4. Deploy no Vercel

### 1.4 Comandos Manuais (CLI)

```bash
# Instalar Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy preview
vercel

# Deploy produção
vercel --prod
```

---

## 2. Deploy do Cron Service (Coolify)

### 2.1 Pré-requisitos

- VPS com Coolify instalado
- Acesso SSH ao servidor
- Repositório Git acessível

### 2.2 Configuração no Coolify

1. **Criar Nova Aplicação**
   - Acesse seu Coolify dashboard
   - Clique em "Add Resource" → "Application"
   - Selecione "Docker"

2. **Configurar Source**

   ```
   Git Repository: seu-repositorio
   Branch: main
   Build Pack: Dockerfile
   Dockerfile Location: apps/cron/Dockerfile
   Docker Context: . (raiz do monorepo)
   ```

3. **Environment Variables**

   These variables are configured in Coolify as runtime variables:

   ```env
   DATABASE_URL=postgresql://user:password@host:5432/tibiarise
   TIBIA_DATA_API_URL=https://api.tibiadata.com/v4
   POSTHOG_API_KEY=phc_...
   POSTHOG_HOST=https://us.i.posthog.com
   NODE_ENV=production
   ```

   `DATABASE_URL` is not required during the Docker build. The Dockerfile
   generates Prisma Client with a local placeholder URL and only uses the
   real database URL when a scheduled task runs. Do not pass production
   database credentials as Docker build arguments.

### 2.3 Configurar como Cron Job

No Coolify, você pode configurar o container para rodar como cron:

**Opção A: Scheduled Tasks no Coolify**

1. Na aba "Scheduled Tasks"
2. Adicione uma tarefa:

   ```
   Name: Seed Experience
   Command: node dist/index.js seed --berlin-hours=1,4,7,10,13,16,19,22
   Cron Expression: 50 * * * *

   Name: Seed Experience (fallback pós server save)
   Command: node dist/index.js seed --berlin-hours=11
   Cron Expression: 5 * * * *
   ```

3. Adicione as tarefas de manutenção:
   ```
   Name: Housekeeping
   Command: node dist/index.js cleanup --berlin-hours=4
   Cron Expression: 30 * * * *

   Name: Ownership Check
   Command: node dist/index.js ownership --berlin-hours=2
   Cron Expression: 30 * * * *

   Name: Rename Merge
   Command: node dist/index.js renames --berlin-hours=3
   Cron Expression: 15 * * * *
   ```

   O Coolify roda as tarefas no fuso do servidor e não tem fuso por tarefa.
   Como o server save segue o horário de verão de Berlim, nenhum horário fixo
   em outro fuso acerta o ano todo. Por isso cada tarefa dispara de hora em
   hora e o `--berlin-hours` deixa rodar só nas horas de Berlim listadas. Nas
   outras ela loga `cron.job.skipped` e sai com 0. Isso funciona com qualquer
   fuso de servidor com offset de hora cheia (UTC, America/Sao_Paulo). O
   porquê dos horários está em `docs/OBSERVABILITY.md` (seção Cron
   monitoring).

**Opção B: Crontab no Container**

Modifique o Dockerfile para usar crontab interno:

```dockerfile
# Adicione ao final do Dockerfile
# crond usa o fuso do container: defina TZ=Europe/Berlin.
RUN echo "50 1,4,7,10,13,16,19,22 * * * cd /app/apps/cron && node dist/index.js seed >> /var/log/cron.log 2>&1" >> /etc/crontabs/root
RUN echo "5 11 * * * cd /app/apps/cron && node dist/index.js seed >> /var/log/cron.log 2>&1" >> /etc/crontabs/root
RUN echo "30 4 * * * cd /app/apps/cron && node dist/index.js cleanup >> /var/log/cron.log 2>&1" >> /etc/crontabs/root
RUN echo "30 2 * * * cd /app/apps/cron && node dist/index.js ownership >> /var/log/cron.log 2>&1" >> /etc/crontabs/root
RUN echo "15 3 * * * cd /app/apps/cron && node dist/index.js renames >> /var/log/cron.log 2>&1" >> /etc/crontabs/root

CMD ["crond", "-f", "-d", "8"]
```

**Opção C: Container que executa uma vez e sai**

Para jobs que devem rodar via external scheduler (GitHub Actions, etc):

```bash
# Seed
docker run --rm -e DATABASE_URL=... tibiarise-cron node dist/index.js seed

# Cleanup
docker run --rm -e DATABASE_URL=... tibiarise-cron node dist/index.js cleanup
```

### 2.4 Health Check

Adicione um health check no Coolify:

```
Health Check Path: (não aplicável para cron)
Restart Policy: on-failure
```

### 2.5 Build Manual via SSH

```bash
# No servidor VPS
cd /path/to/tibiarise

# Pull latest
git pull origin main

# Build cron
docker build -f apps/cron/Dockerfile -t tibiarise-cron .

# Run seed job
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  tibiarise-cron node dist/index.js seed
```

---

## 2b. Party Live Service (Coolify, opcional)

> O Party Live está desligado por padrão. Ele só aparece no companion para quem
> a flag `companion-party-live` do PostHog cobrir. Sem a flag, este serviço não
> recebe tráfego e não precisa existir.

`apps/live` atende só os heartbeats e a lista da party do Companion
(`/api/companion/presence` e `/api/companion/parties/:id/presence`). Na Vercel
cada uma dessas requisições é uma invocação cobrada; num processo sempre
ligado custa quase nada. Enquanto ele não estiver no ar, o site atende essas
rotas sozinho.

### 2b.1 Criar o app no Coolify

- **Build Pack**: Dockerfile, **Dockerfile Location**: `/apps/live/Dockerfile`, **Base Directory**: `/`
- **Porta**: `3001`, health check em `/health`
- **Domínio**: um subdomínio do site (ex.: `live.tibiarise.com`). O app só aceita hosts do próprio site, por HTTPS.
- **Variáveis**: `DATABASE_URL` (a mesma do cron) e `AUTH_SECRET` (**a mesma da Vercel**, senão nenhum token confere).

### 2b.2 Mandar os apps para lá

Na Vercel, defina `COMPANION_LIVE_URL=https://live.tibiarise.com` e faça
redeploy. A próxima resposta do site leva `liveUrl` e os apps passam a falar
com o serviço. Para voltar, apague a variável: o serviço responde com
`liveUrl: null` e os apps voltam ao site. Um app que falha 3 vezes seguidas no
serviço também volta ao site sozinho.

### 2b.3 Ritmo e freio de emergência

Valem nos dois lados (Vercel e `apps/live`), sem lançar versão do app:

| Variável | Padrão | Efeito |
| --- | --- | --- |
| `COMPANION_KEEPALIVE_MS` | `30000` | Heartbeat quando nada mudou (15 s–15 min) |
| `COMPANION_PARTY_POLL_MS` | `10000` | Leitura da party com o Party Live aberto (5 s–15 min) |
| `COMPANION_LIVE_PAUSED` | vazio | `1` responde 503 + `Retry-After: 600` antes de tocar no banco |
| `COMPANION_LIVE_URL` | vazio | Host do Party Live (ver 2b.2) |

---

## 3. Configuração do Banco de Dados

### 3.1 Migrations

As migrations devem ser executadas antes do primeiro deploy:

```bash
# Localmente, com acesso ao banco de produção
cd packages/database
DATABASE_URL="postgresql://..." npx prisma migrate deploy
```

### 3.2 Opções de Hosting PostgreSQL

| Provider        | Plano Gratuito   | Prod Recomendado     |
| --------------- | ---------------- | -------------------- |
| **Supabase**    | 500MB            | Sim                  |
| **Neon**        | 0.5GB            | Sim                  |
| **Railway**     | $5 credits       | Sim                  |
| **PlanetScale** | 5GB (MySQL)      | Não (não é Postgres) |
| **AWS RDS**     | 750h/mês (1 ano) | Sim                  |

---

## 4. CI/CD com GitHub Actions

### 4.1 Workflow para Vercel (automático)

O Vercel já configura automaticamente via GitHub integration.

### 4.2 Workflow para Cron (Coolify)

Crie `.github/workflows/deploy-cron.yml`:

```yaml
name: Deploy Cron to Coolify

on:
  push:
    branches: [main]
    paths:
      - "apps/cron/**"
      - "packages/database/**"

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Coolify Deploy
        run: |
          curl -X POST "${{ secrets.COOLIFY_WEBHOOK_URL }}"
```

### 4.3 Secrets Necessários

No GitHub Repository Settings → Secrets:

```
COOLIFY_WEBHOOK_URL: (URL do webhook do Coolify)
```

---

## 5. Monitoramento

### 5.1 Logs

**Vercel:**

- Dashboard → Deployments → View Logs
- Ou via CLI: `vercel logs`

**Coolify:**

- Dashboard → Application → Logs
- Ou via SSH: `docker logs tibiarise-cron`

### 5.2 Alertas Recomendados

Configure alertas para:

- Falha no cron job
- Erro de conexão com banco
- Alto uso de memória/CPU

Os thresholds, monitores, probes e destinatários que precisam de validação estão
definidos no runbook canônico em `docs/OBSERVABILITY.md`.

---

## 6. Troubleshooting

### Problema: Prisma Client não encontrado

```bash
# Regenerar Prisma
npm run db:generate
```

### Problema: Workspaces não resolvendo

```bash
# Limpar e reinstalar
rm -rf node_modules
rm package-lock.json
npm install
```

### Problema: Build falhando no Vercel

Verifique:

1. Root Directory está correto
2. Environment variables configuradas
3. Build command inclui `npm install` na raiz

### Problema: Cron não executando no Coolify

Verifique:

1. Logs do container
2. Permissions do crontab
3. Environment variables corretas

---

## 7. Checklist de Deploy

### Primeiro Deploy

- [ ] Banco de dados PostgreSQL provisionado
- [ ] Migrations executadas (`prisma migrate deploy`)
- [ ] Environment variables configuradas no Vercel
- [ ] Environment variables configuradas no Coolify
- [ ] Secrets do NextAuth configurados
- [ ] Google OAuth credentials configuradas
- [ ] DNS apontando para Vercel

### Cada Deploy

- [ ] Testes passando localmente
- [ ] Build local funcionando (`npm run build`)
- [ ] Migrations pendentes aplicadas
- [ ] Review das environment variables

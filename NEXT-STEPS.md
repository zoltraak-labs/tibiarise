# Analytics: o que falta

Pendências da auditoria de analytics de 17 de dezembro de 2026. A auditoria e o plano em fases estão no [documento do plano](https://claude.ai/artifact/XjFzAB4cuvA94i5zgQrL3d). Como o analytics funciona hoje está em [`docs/ANALYTICS.md`](docs/ANALYTICS.md). Cada item diz o que é, por que ficou e o que "pronto" significa.

## 1. Logo depois de mergear e fazer o deploy

### Migração
- A migração `20261217120000_analytics_server_events` roda no `deploy:web` (`db:migrate`). Ela só adiciona: duas colunas em `User` e uma tabela nova vazia. Contas antigas ficam com `createdAt` nulo, porque a data real não existe.
- Pronto quando: `SELECT count(*) FROM "ProductActiveDay"` responde, e uma conta nova ganha `createdAt`.

### Agendar duas tarefas no Dokploy (não antes do deploy)
- `snapshot`: `node dist/index.js snapshot`, `0 12 * * *`. Se agendar antes do código novo estar no ar, o cron responde "Unknown job" e o alerta de falha dispara.
- `cleanup`: `node dist/index.js cleanup --berlin-hours=4`, `30 * * * *`. A retenção de XP agora é de 400 dias, então o primeiro `cleanup` em janeiro não apaga o que a Retrospectibia 2026 lê.
- Pronto quando: `product_daily_snapshot` e `cron_job_completed` com `job = cleanup` aparecem no PostHog.

### Conferir no PostHog em 24 horas
- Os cinco painéis "TibiaRise ·" têm gráficos que só enchem depois do deploy: `verification_*`, `hunt_logged`, `companion_*`, `overlay_active_day` e `product_daily_snapshot`.
- Contas só entram nos eventos do servidor depois de abrir o site já logadas, porque é o navegador que informa a escolha de cookies. Quem usa só o Companion ou só o overlay, sem abrir o site, não é medido pelos eventos individuais. O snapshot do banco cobre esse buraco.

## 2. Decisões e ações suas

- **Alerta do cron por e-mail:** o alerta "TibiaRise: tarefa do cron falhou" vai para `hi@guilhermevieira.dev`. Para `code@gitlher.me` receber, convide-o ao projeto do PostHog e inscreva-o no alerta.
- **Dados antigos no PostHog** continuam com nomes e códigos nas URLs. Apagar exige ação sua no projeto.
- **Texto de privacidade:** os eventos do servidor usam a escolha de cookies que a pessoa já deu. Vale uma revisão de LGPD/GDPR se quiser que a política diga isso de forma explícita.

## 3. Conferir amanhã

- `ownership` e `renames` rodaram de verdade na madrugada de 18 de dezembro? No Dokploy os disparos pulados também aparecem como "done": o sinal certo é `cron_job_completed` no PostHog, e quantos personagens perderam a verificação.
- O desafio ao robô no Cloudflare reduziu os acessos de Chrome em Linux? Antes eram cerca de 6 mil por dia.

## 4. Medições que dependem do banco de produção

- O snapshot diário responde a maior parte (contas, Companions, overlays, parties, hunts por origem). O que ele não tem: retenção por mês de cadastro, que depende de `User.createdAt` e só fica útil daqui a algumas semanas.

## 5. Decisões de produto, depois de quatro semanas de dados

- Aplicar a tabela de decisão do plano: manter, juntar ou cortar. Candidatos hoje: Boss Companion (ninguém voltou), comparador, Rise Card e conquistas para dentro do perfil.
- Mudanças que os dados já pedem e que não dependem de nenhum evento novo: login a partir do perfil (50 pessoas, 2 entraram), salvar o resultado do Charm Finder, convite no fim da Retrospectibia e oferta do Companion logo após verificar.

## 6. Ficou de fora desta entrega

- O trio `tool_started`, `tool_completed` e `tool_failed`: `tool_used` passou a valer uma vez por página, quando a ferramenta produziu algo, para não quebrar o histórico.
- O download do Companion no painel da conta: a branch `feat/overlay-live-progress` mexe na mesma linha. Fazer depois dela.
- Gravação de sessão: ela grava o texto da tela, incluindo nomes de personagem. Avaliar máscara quando a cota normalizar.
- O Companion 0.4.0 fez 73 mil chamadas em 23 horas a `/api/companion/presence`, que responde 404. Antes de lançar, o app deve esperar mais entre tentativas depois de um erro.
- Teste A/B: com cerca de 100 visitantes por semana, levaria meses para mostrar diferença.

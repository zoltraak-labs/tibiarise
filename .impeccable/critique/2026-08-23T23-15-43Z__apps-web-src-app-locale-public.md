---
target: all tibiarise public website, all pages, structure and everything else
total_score: 22
max_score: 40
na_heuristics:
p0_count: 0
p1_count: 4
timestamp: 2026-08-23T23-15-43Z
slug: apps-web-src-app-locale-public
---
## Design Health Score

| # | Heurística | Nota | Principal problema |
|---|---|---:|---|
| 1 | Visibilidade do status do sistema | 2 | Loaders e toasts existem, mas falhas de SSE/clipboard podem ser silenciosas e alguns sucessos são anunciados sem confirmação. |
| 2 | Correspondência com o mundo real | 3 | O modelo mental de Tibia é excelente; a experiência em português ainda vaza bastante inglês. |
| 3 | Controle e liberdade | 2 | Reset/cancelamento são irregulares; erro público não oferece retry e configurações do Boss Room não se comportam como diálogo. |
| 4 | Consistência e padrões | 2 | Tokens são coesos, mas navegação, breadcrumbs, localização e espaçamento divergem. |
| 5 | Prevenção de erros | 2 | Há restrições úteis, porém XP/timers com zero e destinos autenticados não são prevenidos ou explicados adequadamente. |
| 6 | Reconhecimento em vez de memorização | 2 | Cards são claros isoladamente, mas o site não distingue bem recursos públicos, privados e institucionais. |
| 7 | Flexibilidade e eficiência | 2 | Paste/drop, presets e comandos ajudam; fluxos importantes continuam frágeis para teclado e uso rápido. |
| 8 | Estética e design minimalista | 3 | Linguagem visual disciplinada; repetição de cards e conteúdo aditivo achatam a hierarquia. |
| 9 | Reconhecimento e recuperação de erros | 2 | Alguns erros são úteis, mas sucessos falsos e estados genéricos comprometem confiança. |
| 10 | Ajuda e documentação | 2 | Metodologia, FAQs e dicas existem, mas são inconsistentes e frequentemente aparecem depois da tarefa. |
| **Total** |  | **22/40** | **Aceitável — melhorias significativas necessárias** |

## Veredito de especificidade

O TibiaRise é específico no produto e parcialmente intercambiável na composição. “Arsenal”, Hunt Analyzer, distribuição de loot, alocação de charms, rankings por server save e timers sincronizados de bosses pertencem genuinamente a este produto. A paleta papel/tinta/sálvia, DM Sans + DM Mono e os detalhes tabulares criam uma personalidade calma, analítica e comunitária.

Por outro lado, o shell fixo, grades de cards, títulos de 30px, breadcrumbs mono e ícones contidos poderiam servir a um dashboard financeiro ou fitness após trocar os substantivos. O universo de Tibia vive mais no texto e nos dados do que na composição, nos momentos de interação e nas transições entre páginas.

O detector determinístico retornou `[]`: zero findings, zero regras e zero arquivos sinalizados. Isso não invalida os problemas encontrados; mostra que eles são principalmente sistêmicos, semânticos, responsivos e comportamentais, fora dos padrões mecânicos cobertos pelo detector. Não houve falsos positivos.

Não há overlay visual confiável: o navegador da sessão retornou “No browser is available”, portanto não foi possível criar aba, validar viewport, executar injeção mutável, obter screenshots ou ler o console. O fallback foi HTML real renderizado com HTTP 200 em `/pt`, `/pt/tools`, `/pt/tools/loot-split`, `/pt/world` e `/pt/support`, combinado com inspeção de código e classes responsivas.

## Impressão geral

O site já tem uma base melhor que a média de ferramentas comunitárias: identidade coerente, tarefas reais e resultados úteis. A maior oportunidade não é “embelezar”; é transformar o conjunto de páginas em uma jornada legível de descoberta, confiança e retorno. Hoje a homepage parece simultaneamente busca, catálogo e porta para dashboard; as ferramentas operam bem no happy path, mas perdem credibilidade nos estados de falha; e o site termina sem uma camada global de confiança.

## O que funciona

1. **As ferramentas modelam trabalho real de Tibia.** Comandos de transferência, cálculos de XP, charms, server saves, party data e alertas de boss entregam resultados concretos, não calculators genéricas.
2. **O sistema visual é coeso.** Neutros quentes, sálvia/terra, tipografia funcional, raios compactos e números tabulares formam uma identidade analítica apropriada.
3. **Há boa intenção de transparência.** Rankings explicam metodologia; Boss Companion declara limitações; partnerships explicam princípios; várias ferramentas têm FAQs e empty states úteis.

## Carga cognitiva e jornada emocional

A homepage apresenta 12 instâncias de ação depois da busca — três links de dashboard e nove cards de features — cobrindo dez destinos únicos. O diretório soma cinco ferramentas iguais em peso, sem “comece aqui” ou indicação de conta necessária. Charm Finder expõe 14 charms mais selecionar/limpar tudo antes dos demais parâmetros. O simulador apresenta quatro presets, quatro campos e calcular, embora também atualize reativamente.

A entrada é boa: “Sua jornada no Tibia, mapeada” comunica competência e leva à busca. O pico emocional acontece nos resultados — transfers exatas, projeções, setups de charms e timers sincronizados. O vale surge quando clipboard, SSE ou cálculo falham silenciosamente ou contradizem o feedback. O encerramento também é fraco: o rodapé completo existe no código, mas não é montado, então páginas terminam sem fechamento de confiança, comunidade, contato ou próximo passo.

## Problemas prioritários

### P1 — Feedback operacional pode ser falso ou contraditório

**Por que importa:** Boss Room, Loot Split e simulador lidam com combate, dinheiro e planejamento; um “sucesso” falso destrói confiança mais rápido que um erro explícito.

**Evidência:** Boss Room fecha o editor e anuncia sucesso mesmo após falha de sincronização; copy-link não aguarda clipboard. Loot Split suprime erro do clipboard e muda o rótulo para copiado. XP diária zero projeta hoje em um lugar e infinito em outro.

**Correção:** retornar sucesso/falha das operações assíncronas, confirmar antes do toast, preservar o editor após falha, validar intervalos positivos e exibir “estimativa indisponível” para XP zero.

**Comando sugerido:** `$impeccable harden`

### P1 — Interações centrais falham semanticamente e o Loot Split tem risco mobile

**Por que importa:** usuários de teclado/leitor de tela não conseguem completar Charm Finder e configurações do Boss Room de forma confiável. Em telas estreitas, o layout principal do Loot Split usa `grid-cols-[420px_1fr]` sem breakpoint, podendo comprimir ou transbordar.

**Evidência:** charms são `<div>` clicáveis imitando checkboxes; configurações de boss usam `<div>` fixo sem semântica/foco/Escape; botões de ícone não têm nomes; a grade do Loot Split é fixa, embora a tabela interna trate overflow.

**Correção:** checkboxes nativos com labels, Dialog existente com foco e Escape, nomes acessíveis, `aria-current`, live regions e uma grade de uma coluna até o breakpoint apropriado.

**Comandos sugeridos:** `$impeccable audit` e `$impeccable adapt`

### P1 — Português, formatação e promessas do produto são inconsistentes

**Por que importa:** mistura de idioma parece produto inacabado; claim incorreto é problema de confiança, não apenas copy.

**Evidência:** simulador mistura “Hunt Performance”, “XP per day”, “Hours per Day”, “Calculate” e usa `en-US`; comparação e Loot Split mantêm vários labels em inglês. A FAQ em português afirma uso automático do histórico monitorado, mas o simulador inicializa valores fixos e não integra personagem/histórico.

**Correção:** mover toda string e formatter para recursos por locale; auditar claims contra comportamento real; implementar a integração ou remover a promessa.

**Comando sugerido:** `$impeccable clarify`

### P1 — Arquitetura e navegação não explicam os limites do produto

**Por que importa:** visitantes não sabem o que é gratuito, o que exige conta e onde encontrar confiança institucional. Isso reduz descoberta, conversão e previsibilidade.

**Evidência:** três dos nove cards da home levam ao dashboard sem badge de conta; drawer mobile mostra quatro ferramentas e omite Boss Companion, enquanto `/tools` mostra cinco; `/partners` não tem entrada global; o rodapé contém privacidade, termos, cookies, Discord, contato e créditos, mas `UnifiedShell` não o renderiza.

**Correção:** uma única fonte de verdade para rotas e navegação; badges “grátis”/“requer conta”; sincronizar desktop/mobile/diretório; restaurar um fechamento global de confiança; posicionar partnerships, suporte e legal como parte da jornada.

**Comando sugerido:** `$impeccable shape`

### P2 — Uma única gramática de cards achata Persuade, Operate e Read

**Por que importa:** home vira catálogo, ferramentas acumulam ajuda abaixo do fluxo e páginas legais parecem cards operacionais longos. O visitante não sente mudança de intenção entre decidir, operar e ler.

**Correção:** home com uma promessa e ação dominante; ferramentas com progressão e ajuda contextual; legal com largura de leitura, sumário e navegação por seção; reduzir breadcrumbs duplicados e cards equivalentes.

**Comandos sugeridos:** `$impeccable layout` e `$impeccable typeset`

## Personas

**Jordan, iniciante:** não distingue recurso público de recurso autenticado; a busca depende de placeholder; “Arsenal”, Hunt Analyzer, proc e transfer syntax presumem conhecimento; cinco ferramentas iguais não oferecem ponto de partida.

**Sam, teclado/leitor de tela:** não consegue alternar os charms pelo caminho padrão; o overlay do boss não tem semântica nem contenção de foco; estados de timer/conexão não são anunciados; labels visuais nem sempre estão associados.

**Riley, stress tester:** XP zero gera resultado contraditório; timer zero entra no cálculo; sincronização falha e ainda mostra sucesso; clipboard negado pode aparecer como copiado; reconexão SSE fica no console.

## Observações menores

- Breadcrumbs hardcode “Home” e “Arsenal TibiaRise” em `/pt`; blocos SEO criam um segundo breadcrumb.
- O error boundary público está em inglês e só oferece Home, apesar de já existirem traduções de retry/erro.
- O ticker infinito não apresenta branch de `prefers-reduced-motion` ou pausa no código.
- `BentoGrid` e `ProfitTicker` independentes parecem composições legadas não usadas.
- Support fala em “cartas in-game” sem informar o destinatário.
- Terms promete avisos no rodapé, mas o rodapé não está montado.
- Labels mono de 9–12px e texto `ink-3`/50% merecem medição de contraste e legibilidade em browser real.

## Questões estratégicas

- A homepage é primariamente uma busca de personagem ou um catálogo de tudo?
- Um recurso que exige conta deveria parecer idêntico a uma ferramenta gratuita?
- “Arsenal” poderia virar um modelo real de recomendação, ferramentas recentes e categorias por tarefa?
- Legal, metodologia e comunidade deveriam participar da conversão, em vez de viver nas bordas?

---

## Continuação — evolução pública em fases (opção C)

**Data:** 2026-08-23
**Status:** implementação concluída; este snapshot permanece como backlog oficial. A nota 22/40 não foi recalculada porque não houve uma nova crítica completa.

### Fase 1 — confiança operacional

- Boss Room agora só fecha o editor e anuncia sucesso depois de a ação remota confirmar; falhas preservam o contexto, clipboard é aguardado e erros de conexão/reconexão SSE são comunicados.
- Mecânicas de boss são validadas no cliente e no servidor: nomes e voz obrigatórios, intervalo inteiro positivo e pré-alerta inteiro dentro do intervalo.
- Loot Split só confirma cópia depois de o clipboard responder e informa falhas de copiar/colar.
- O simulador trata XP diária zero como estimativa indisponível, sem projetar “hoje”, infinito ou marcos contraditórios.

### Fase 2 — semântica, acessibilidade e mobile

- Charm Finder usa checkboxes nativos com labels, tabs e estados anunciáveis; ações centrais têm alvos de toque adequados.
- Configurações do Boss Room usam o `Dialog` do sistema, com foco/Escape, grupos e nomes acessíveis.
- Loot Split passa para uma coluna antes de `xl`, mantém a tabela com overflow interno e não força uma grade de 420 px no mobile.
- Simulador e criador do Boss Companion receberam labels associados e controles de pelo menos 44 px; wrappers públicos ganharam espaçamento inferior para o dock mobile.
- Breadcrumb compartilhado localiza “Início”; error boundary público oferece retry e retorno para home.

### Fase 3 — idioma, formatação e verdade do produto

- Labels remanescentes do simulador, comparação e Loot Split foram movidos para os dicionários `pt`, `en` e `es`.
- Datas e números públicos afetados usam o locale ativo; usos de `en-US` foram removidos dessas ferramentas.
- A FAQ do simulador agora declara corretamente que a média não é preenchida automaticamente pelo histórico.
- Presets foram nomeados de forma factual e neutra, sem adicionar claims ou capacidades.

### Fase 4 — homepage, arquitetura e navegação

- Uma fonte única (`public-navigation.ts`) alimenta sidebar, dock mobile e diretório de ferramentas; Boss Companion aparece no catálogo compartilhado.
- A homepage deixa de repetir o catálogo e apresenta dois caminhos explícitos: ferramenta gratuita sem conta ou painel autenticado.
- O bloco comunitário foi reduzido a sinais úteis, removendo o ticker infinito legado da composição pública.
- O rodapé global foi montado nas rotas públicas com ferramentas, rankings, suporte, parcerias, legal, cookies, Discord, contato e créditos.
- A identidade de papel/tinta/sálvia e DM Sans + DM Mono foi preservada.

### Verificação registrada

- `npm test --workspace=@tibiarise/web`: **67 passaram, 1 ignorado, 0 falharam**.
- `npm run build --workspace=@tibiarise/web`: **build de produção concluído**, 66 páginas geradas. Permanecem avisos do Next.js sobre a convenção `middleware` e Edge Runtime.
- Biome nos 29 arquivos TS/TSX/JSON alterados: **sem achados**.
- `git diff --check`: **sem erros**.
- Detector final do Impeccable sobre rotas, views e componentes públicos alterados: **0 achados**.
- TypeScript da área alterada: **sem erros introduzidos**. A checagem global ainda acusa quatro débitos preexistentes fora do escopo em `party.actions.ts` (2), `profit-table.tsx` (1) e `observability-validation.ts` (1).
- Browser desktop, 1440×900: homepage verificada com um único `main`, rodapé montado, navegação/arquitetura legíveis e sem overflow horizontal.
- Browser mobile, 390×844: `/pt`, `/pt/tools`, `/pt/tools/loot-split`, `/pt/tools/charm-finder`, `/pt/tools/experience-simulator` e `/pt/tools/boss-companion` verificadas sem overflow horizontal; Loot Split empilha corretamente, Charm Finder expõe 14 checkboxes, e controles do simulador/Boss Companion chegam a 44 px.
- Estado limite verificado no browser: XP diária zero mostra “Indisponível”, sem “hoje” ou infinito.
- Limitação do ambiente local observada durante o passe: banco indisponível deixou métricas comunitárias vazias e o Auth.js registrou `UntrustedHost` em `localhost`; isso não impediu a inspeção das rotas públicas.

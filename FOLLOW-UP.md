# Riselings: o que falta depois da PR #100

Lista do que ficou de fora, em ordem de prioridade. Cada item diz o que é, por que ficou e o que "pronto" significa.

## 1. Antes de ligar em produção

### Calibrar os números com dados reais
- `npm run pet-calibrate --workspace=@tibiarise/cron` precisa rodar contra uma cópia de produção ou uma réplica de leitura. A saída da PR vem de dados sintéticos e não serve.
- Conferir a distribuição de dias até o Lv 10 e o Lv 30, e ajustar se preciso: teto de 30 faíscas por ciclo, curva `n² + 10n`, pesos de presença, desempenho, Companion e sequência.
- Pronto quando: a saída real está na descrição da PR e os números foram aceitos ou ajustados com testes atualizados.

### Conferência visual que não foi feita
- Tema claro em todas as telas novas.
- Largura de 390 px: painel, página do Pet, perfil, party, configurações.
- Movimento reduzido e a preferência "Parado" (primeiro frame nos loops, último frame nas animações de uma vez).
- Diálogo de verificação (`?verify=1`) com as três rachaduras e a eclosão.
- Banner de refeição, modal de evolução (Lv 10) e banner de volta, com ciclos simulados.
- Overlay numa fonte de navegador do OBS, disparando um alerta de level up e um de boss.
- Com `RISELINGS_ENABLED` desligado, confirmar que site e Companion ficam como antes.
- Capturas de cada tela nos dois temas e um GIF da eclosão e do overlay para a descrição da PR.

## 2. Companion (precisa de Rust e de uma máquina Windows)

- Rodar `cargo test --workspace`. As mudanças em `core/src/api.rs` (`Pet`, campo `pet` em `Account` e dois testes) **nunca foram compiladas**.
- Ícone da bandeja com o pet: 32 px com o corpo inteiro e 16 px com a cabeça. As tiras `tray_{espécie}_{corpo}_{32|16}` já são geradas e empacotadas, falta o código Rust (cochilando enquanto vale o aviso de 30 minutos, troféu por 30 minutos depois de um boss, marca do R sem pet).
- Notificação do Windows de level up e boss com o pet e o "+N faísca no próximo save".
- Gravar "Mostrar o pet" nas configurações do Rust (hoje fica em `localStorage` da janela e não afeta a bandeja).
- Conferir a janela de status, o pareamento e a notificação com `TIBIARISE_SERVER_URL=http://localhost:3000`.

## 3. Arte

### Acessórios (hoje escondidos)
- A lógica está pronta e salva: regra de material por tier (`accessoryMaterial`), mapa de badge para item e escolha de até 2 visíveis (`Pet.accessories`).
- A arte não existe, então as seções "Acessórios" na página do Pet e nas configurações estão desligadas por `ACCESSORY_ART_READY` em `apps/web/src/domains/pet/accessories-flag.ts`.
- Falta desenhar 8 itens (colar de presa, asinhas, faixa de campeão, pergaminho, relógio de bolso, cachecol, bolsinha de gold, bandeirinha) em 5 materiais, ancorados nos 20 corpos, e fazer o `petSprite` e o gerador sobrepor os itens visíveis.
- Pronto quando: os itens aparecem no sprite e a flag vira `true`. O painel do perfil também está sem a linha "Acessórios"; `PublicPet.accessories` já carrega a lista.

### Combinações que o gerador não encaixa
- 38 itens em `apps/web/public/riselings/fallbacks.json`: humores `trofeu` e `chamas` dos corpos que ocupam os 32 px inteiros, e o ícone de bandeja com troféu desses corpos. Hoje caem no idle do mesmo corpo.
- Precisam de pixel artist, ou de uma regra que coloque o troféu ao lado da cabeça em vez de acima.

### Revisão humana
- Tudo o que o gerador produziu é protótipo: humores, refeição, caminhada e bandeja dos 20 corpos. O handoff já avisa que Bô filhote e as folhas do Musgo pedem ajuste manual.

## 4. Produto e UI

- Perfil: o design mostra o chip "com {pet} · Pet Lv N" ao lado do nome do personagem. Hoje é um painel logo abaixo do cabeçalho, porque o `ProfileHero` não tem esse encaixe.
- Matilha: os pets andam em fila no design. Hoje aparecem parados numa linha.
- Home: a seção dos ovos aparece para todos (a página é cacheada). Esconder para quem já tem pet exige uma leitura no cliente.
- Variante de evolução do RiseCard: o card de evolução existe (`/api/og/evolution/[name]`), mas o botão "Mandar no Discord" só abre a imagem. Falta um jeito de enviar de fato.
- Recap: a narração do pet entrou no recap em imagem. Não existe e-mail semanal, e esta feature não cria um.
- Nome "Riselings" é provisório. Todo texto sai de `Riselings` nos dicionários, então a troca é num lugar só.

## 5. Medição

- Montar no PostHog o funil login → `character_verified`, separado por `had_egg`, antes e depois do lançamento.
- Acompanhar `pet_egg_chosen`, `pet_hatched`, `pet_meal_seen`, `pet_evolved`, `pet_hidden` e `pet_settings_changed`.
- `had_egg` só é `true` quando a verificação choca um ovo. Quem verifica um segundo personagem com pet já chocado aparece como `false`.

## 6. Qualidade e manutenção

- Um story do `PetSprite` no Storybook de `packages/ui` e testes de componente (movimento reduzido, modo de uma vez só).
- Auditoria de acessibilidade: `alt` dos sprites, alvos de 44 px, foco nos diálogos novos.
- Registrar "Faísca" (Spark) e "Riseling" na linguagem do domínio em `CONTEXT.md`.
- `.specs` está no `.gitignore`, então os boards de design e o `HANDOFF.md` não estão no repositório. Decidir se os que ainda valem devem ser versionados.
- A hidratação do `data-reveal` avisa no console em dev. Já existia antes desta feature.

## 7. Fora de escopo (continua fora)

- Chat da Twitch (`!pet`).
- E-mail semanal.
- Mais de um pet por conta, Risedex e cosméticos sazonais.
- Economia (trocar, vender ou comprar pet ou acessório).
- Qualquer mecânica de fome, punição ou morte do pet.
- Sprites, criaturas ou nomes de monstros da CipSoft.

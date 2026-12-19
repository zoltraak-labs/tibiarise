# tibiarise — identidade visual

Fonte: PDF «TibiaRise · identidade visual Versão 1 · dez 2026» e `DESIGN.md`. O desenho canônico do logo está em `packages/ui/src/components/Logo.tsx`. O favicon SVG é `apps/web/public/mark.svg`.

A marca troca o R com faísca no quadrado índigo por três quadrados: dois no chão e um que sobe. Calma e precisa, do favicon ao overlay da live.

## Conceito

Três quadrados, um que sobe. Cada quadrado mede 6, com vão de 2.

1. **Base.** Dois quadrados no chão, em tinta. Nunca levam cor.
2. **Degrau.** O terceiro sobe um degrau e é o único em índigo. É o próximo nível e o único ponto de cor da marca.
3. **Minúsculas.** O wordmark é `tibiarise`, em Allo 600, sem ponto final. O símbolo já sobe; o texto só diz o nome.

Sai o R com faísca no quadrado índigo arredondado.

## Versões

O logo principal é o símbolo com o wordmark. A cor entra só no degrau, no índigo certo para o fundo.

| Versão | Uso | Cores |
| --- | --- | --- |
| Sobre claro | fundo claro | tinta `#15161A` no texto e na base; índigo `#4B4CD6` no degrau |
| Sobre escuro | fundo escuro | papel `#F2F2EF` no texto e na base; índigo claro `#8C8DFF` no degrau |
| Tinta única | impressão, carimbo, fundo sem controle de cor | uma cor, sem índigo (`tone="mono"`) |
| Branco único | índigo ou foto escura | papel `#F2F2EF`, sem outra cor (`tone="white"`) |

O símbolo sozinho vai em favicon, avatar e ícone de app. A partir de 16 px os três quadrados ainda se leem; abaixo disso, não use.

A versão editorial sobe o pingo do último i. Só em tinta, só para cards e redes, nunca no lugar do logo principal.

## Cor e tipo

| Nome | Hex | Uso na marca |
| --- | --- | --- |
| Tinta | `#15161A` | texto, base do símbolo, fundo escuro da marca, quadrado do ícone |
| Papel | `#F2F2EF` | fundo claro e texto no escuro |
| Pedra | `#E6E6E0` | superfícies e cartões no claro |
| Índigo | `#4B4CD6` | o degrau, sobre fundo claro |
| Índigo claro | `#8C8DFF` | o degrau, sobre fundo escuro |
| Cinza | `#3A3C42` · `#55575E` | texto de apoio e rótulos no claro |

Ponto final: sem ele por padrão. Se precisar, em tinta, nunca em índigo.

Tipografia: tudo em Allo. Logo e títulos em Allo 600 com ROND 50. Texto, números, rótulos e tags em Allo 400/500. Sem serifa e sem mono.

Os tokens de interface em `DESIGN.md` ainda usam fundo escuro `#0D0E10` e cinzas `#6B6E76` / `#9A9DA5`. Essa diferença com a paleta da marca fica registrada; este guia não troca os tokens do site.

## Onde a marca aparece

- **Navegação.** Lockup à esquerda, 24 px de altura, nas duas versões do tema.
- **Favicon e ícone do app.** Quadrado de tinta com o símbolo em papel e índigo claro. Em 16 px o favicon aparece sem o quadrado. Os PNG saem de `scripts/generate-pwa-icons.js`.
- **Companion.** Título da janela e menu da bandeja levam só o símbolo, em 16 px.
- **Avatar de Discord e redes.** Círculo de tinta. O de índigo com branco único fica para campanhas.
- **Card de level up.** Fundo de tinta, o logo no topo e o número em destaque. O símbolo grande fica apagado, com o degrau em índigo claro.
- **Overlay da live.** Faixa de tinta no canto. O ícone aparece em 40 px.
- **Rodapé e assinatura.** O logo do app fica à esquerda. A assinatura «feito pela Zoltraak Labs» fica à direita, só texto.

O PDF descreve essa assinatura «em mono» e, na seção de tipo, pede tudo em Allo, sem mono. O rodapé do site hoje usa Allo. A escolha entre as duas frases do PDF fica em aberto.

## Regras

Faça:

- Deixe um quadrado do símbolo de espaço livre em todos os lados.

Não faça:

- Outra cor no degrau. Só índigo.
- Ponto final em índigo.
- Girar ou espelhar o degrau. Se desce, não é Rise.
- Serifa ou maiúsculas no wordmark. Sempre `tibiarise`, em Allo 600, em minúsculas.

O símbolo nunca ganha um quadrado de fundo, exceto como ícone de app ou tile de avatar.

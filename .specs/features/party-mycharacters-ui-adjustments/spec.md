# Spec: Party & My Characters UI Adjustments

## Problem Statement

Três telas do web app divergem dos arquivos de design em `ui_kits/tibiarise-app/` (fonte da verdade, DesignSync project `6de9f1d3-a355-4cfa-9f1f-c98542d764eb`):

1. **Party card na lista** — não tem o botão Invite que já está especificado no design
2. **Party Dashboard header** — não tem o botão "Loot Split" que já está especificado no design
3. **Meus Personagens** — usa tabela + fluxo de verificação full-screen bifurcado; o design especifica grid de cards sempre visível com modal de adição

## Design Sources

| Design File | Elementos Relevantes |
|-------------|----------------------|
| `ui_kits/tibiarise-app/PartyTrackerScreen.jsx` | Party card com "Ver Dashboard" + "Invite" em flex row |
| `ui_kits/tibiarise-app/PartyDashboardScreen.jsx` | Header actions: Loot Split, Ver Página Pública, Public/Private, Invite |
| `ui_kits/tibiarise-app/MyCharactersScreen.jsx` | Grid de cards com slot dashed, modal de adição |

## Scope

**In scope:**
- Adicionar botão Invite em `party-card.tsx`
- Adicionar botão Loot Split no header de `party-dashboard.tsx`
- Redesign de `characters.tsx` e `character-grid.tsx`: grid cards + modal de verificação
- Atualizar `MyCharactersScreen.jsx` no UI kit: modal com fluxo de verificação por código

**Out of scope:**
- Reestruturação das tabs do party dashboard (Dashboard / Overview / Sessions / ...)
- Métricas XP Hoje e Último rastreio nos cards (requerem extensão de API — backlog separado)
- Outras páginas de dashboard

## Acceptance Criteria

**AC1** — Invite no card: WHEN o usuário visita `/dashboard/party` THEN cada party card SHALL exibir dois botões em flex row: "Ver Dashboard" (flex-1, primário) e "Invite" (secundário, ícone link). Clicar em "Invite" SHALL abrir o modal de convite com o link.

**AC2** — Loot Split no dashboard: WHEN o usuário visita `/dashboard/party/[id]` THEN o header SHALL exibir um botão "Loot Split" à esquerda dos outros botões de ação. Clicar SHALL navegar para `/tools/loot-split`.

**AC3** — Grid de personagens: WHEN o usuário visita `/dashboard/characters` THEN a página SHALL exibir o grid de character cards ALWAYS, sem bifurcação entre estado-form e estado-tabela.

**AC4** — Slot de adição no grid: WHEN o grid exibe personagens THEN o último slot SHALL ser um card com borda dashed e ícone "+" para adicionar personagem.

**AC5** — Modal de verificação: WHEN o usuário clica em "Adicionar Personagem" ou no slot dashed THEN um Dialog SHALL abrir com o fluxo de verificação existente de 3 passos (input nome → código de verificação → sucesso). O fluxo de verificação por código SHALL ser mantido intacto.

**AC6** — Header DS pattern: WHEN o usuário visita `/dashboard/characters` THEN o header SHALL seguir o padrão DS (breadcrumb mono + h1 30px medium + subtitle mono) — igual às outras páginas já alinhadas.

**AC7** — UI Kit atualizado: WHEN o arquivo `MyCharactersScreen.jsx` é aberto no design project THEN o modal de "Adicionar Personagem" SHALL mostrar o fluxo de 3 passos com código de verificação (não mais o fluxo de busca simples). O grid de cards SHALL permanecer intacto.

**AC8** — TypeScript: `cd apps/web && npx tsc --noEmit` SHALL passar com zero erros.

**AC9** — Skeleton no grid: WHEN a lista de personagens está carregando THEN SHALL exibir 3 skeleton cards no grid (em vez de nada).

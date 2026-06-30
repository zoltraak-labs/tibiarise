# Tasks: Party & My Characters UI Adjustments

## Dependencies

T1 e T2 são independentes entre si e de T3/T4/T5.  
T3 e T4 devem ser feitas juntas (characters.tsx + character-grid.tsx).  
T5 (UI Kit) é independente de todas as outras.

Gate final: `cd apps/web && npx tsc --noEmit` deve passar com zero erros.

---

## T1 — Adicionar botão Invite no Party Card [DONE]

**Arquivo:** `apps/web/src/components/party/party-card.tsx`

**O que mudar:**

1. Importar `InviteDialog` de `@/components/party/invite-dialog`
2. Adicionar estado local `const [showInvite, setShowInvite] = useState(false)`
3. Substituir o bloco do botão "View Party" (atualmente um `<Link>` sozinho) por um flex row com dois botões:

```tsx
<div className="flex gap-2 mt-4">
  <Link href={`/dashboard/party/${party.id}`} className="flex-1">
    <Button className="w-full font-sans text-[13px] font-medium bg-foreground text-background rounded-[var(--radius-sm)] py-2.5 cursor-pointer hover:opacity-90 transition-opacity">
      {t("buttons.viewParty")}
    </Button>
  </Link>
  <button
    onClick={(e) => { e.preventDefault(); setShowInvite(true); }}
    className="border border-border/60 rounded-[var(--radius-sm)] px-3.5 flex items-center gap-1.5 font-sans text-[12px] text-muted-foreground hover:border-border hover:text-foreground transition-colors"
  >
    <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
    {t("buttons.invite")}
  </button>
</div>
{showInvite && (
  <InviteDialog partyId={party.id} open={showInvite} onOpenChange={setShowInvite} />
)}
```

4. Verificar se `InviteDialog` aceita `partyId` e `open/onOpenChange` como props — ajustar assinatura se necessário (ver `apps/web/src/components/party/invite-dialog.tsx`).

5. Adicionar `"buttons.invite"` nas translations se não existir (`en.json`: "Invite", `pt.json`: "Convidar", `es.json`: "Invitar").

6. Atualizar `PartyCardSkeleton`: adicionar um segundo skeleton de botão pequeno no mesmo flex row.

**Design reference:** `PartyTrackerScreen.jsx` — seção `// ── List view ──`, bloco `<div style={{ display: 'flex', gap: 8 }}>` com "Ver Dashboard" + "Invite".

**Acceptance criteria:** AC1, AC8

---

## T2 — Adicionar botão Loot Split no Party Dashboard [DONE]

**Arquivo:** `apps/web/src/views/dashboard/party-dashboard.tsx`

**O que mudar:**

Localizar o bloco de actions do header (onde ficam View Public Page + PartyVisibilityToggle + InviteDialog). Adicionar antes do primeiro botão existente:

```tsx
<Link href="/tools/loot-split">
  <Button
    variant="outline"
    size="sm"
    className="text-[12px] h-9 px-3.5 gap-1.5 border-border/60 text-muted-foreground hover:text-foreground"
  >
    <svg width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="2"/>
      <path d="M3 9h18M9 21V9"/>
    </svg>
    Loot Split
  </Button>
</Link>
```

A ordem final de botões no header fica: `Loot Split | Ver Página Pública | Public/Private | Invite`.

Adicionar `"buttons.lootSplit": "Loot Split"` nas translations se necessário (o texto é um nome próprio, sem tradução).

**Design reference:** `PartyDashboardScreen.jsx` — seção `{/* Actions */}` no Shell, botão com `onNavigate('loot-split')`.

**Acceptance criteria:** AC2, AC8

---

## T3 — Redesign de characters.tsx (grid cards + modal) [DONE]

**Arquivo:** `apps/web/src/views/dashboard/characters.tsx`

**O que mudar:**

Remover a bifurcação `renderVerificationForm()` / `renderVerifiedCharactersTable()`. Novo layout unificado:

```tsx
return (
  <div className="px-8 py-6">
    {/* Breadcrumb */}
    <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
      <Link href="/" className="text-sage hover:underline">Home</Link>
      <span>›</span>
      <span>Meus Personagens</span>
    </div>

    {/* Header */}
    <div className="flex justify-between items-end mb-7">
      <div>
        <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
          Meus Personagens
        </h1>
        <p className="font-mono text-[12px] text-muted-foreground">
          {verifiedCharacters?.length ?? 0} personagens verificados.
        </p>
      </div>
      <Button
        onClick={() => setShowVerificationForm(true)}
        className="font-sans text-[13px] font-medium bg-foreground text-background rounded-[var(--radius-sm)] px-5 py-2.5"
      >
        <PlusIcon className="w-3.5 h-3.5 mr-1.5" />
        Adicionar Personagem
      </Button>
    </div>

    {/* Grid */}
    <CharacterGrid
      characters={verifiedCharacters ?? []}
      loading={loadingCharacters}
      onAdd={() => setShowVerificationForm(true)}
    />

    {/* Verification Dialog */}
    <Dialog open={showVerificationForm} onOpenChange={setShowVerificationForm}>
      <DialogContent className="max-w-xl">
        <DialogTitle>Adicionar Personagem</DialogTitle>
        {/* Todo o conteúdo existente do renderVerificationForm() vai aqui,
            removendo apenas o wrapper div externo e o heading principal */}
        ...
      </DialogContent>
    </Dialog>
  </div>
);
```

**Estado a manter intacto:** `verificationState`, `characterExistsModal`, `createVerificationCode`, `updateVerificationCode`, `checkVerificationCode`, `requestVerificationCode`, `confirmAndRequestCode`, `verifyCharacter`, `resetVerification` — toda a lógica de mutation permanece igual, apenas reposicionada dentro do Dialog.

**O que remover:**
- `showVerificationForm` como controlador de two-state rendering — agora controla apenas `Dialog open`
- `renderVerificationForm()` e `renderVerifiedCharactersTable()` como funções separadas
- O `container mx-auto py-12 px-4 min-h-[70vh]` wrapper

**O que adicionar:**
- `DialogTitle` com "Adicionar Personagem"
- `import { PlusIcon } from "lucide-react"` (ou usar o ícone SVG inline)
- `import { Link } from "@/i18n/routing"`

**Translations:** Usar `t()` onde existir chave. O header "Meus Personagens" e o subtitle seguem o padrão existente de outras páginas da branch `feat/design-system`.

**Design reference:** `MyCharactersScreen.jsx` — seção do `return (...)` principal com breadcrumb + title row + grid.

**Acceptance criteria:** AC3, AC5, AC6, AC8

---

## T4 — Atualizar character-grid.tsx (slot de adição + skeletons) [DONE]

**Arquivo:** `apps/web/src/components/dashboard/character-grid.tsx`

**O que mudar:**

1. Adicionar prop `onAdd?: () => void` e `loading?: boolean` a `CharacterGridProps`.

2. Quando `loading === true`, renderizar 3 skeleton cards no grid:
```tsx
if (loading) return (
  <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {Array.from({ length: 3 }).map((_, i) => (
      <div key={i} className="bg-card border border-border/60 rounded-[var(--radius-md)] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="space-y-1.5 flex-1">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-14 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-14 rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-4 w-1/3 mt-1" />
      </div>
    ))}
  </div>
);
```

3. Após o `.map()` de character cards, adicionar o slot dashed:
```tsx
{onAdd && (
  <div
    onClick={onAdd}
    className="bg-transparent border border-dashed border-border/60 rounded-[var(--radius-md)] p-5 flex flex-col items-center justify-center gap-2.5 cursor-pointer min-h-[160px] hover:border-border hover:bg-card/30 transition-colors"
  >
    <div className="w-9 h-9 rounded-full bg-card border border-border/60 flex items-center justify-center">
      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </div>
    <span className="font-sans text-[13px] text-muted-foreground text-center leading-snug">
      Adicionar<br/>personagem
    </span>
  </div>
)}
```

4. Importar `Skeleton` de `@tibiarise/ui` (já provavelmente importado em outros componentes).

**Design reference:** `MyCharactersScreen.jsx` — slot dashed no final do grid e skeletons não presentes mas necessários para UX.

**Acceptance criteria:** AC4, AC8, AC9

---

## T5 — Atualizar MyCharactersScreen.jsx no UI Kit [SKIPPED]

**Arquivo (DesignSync):** `ui_kits/tibiarise-app/MyCharactersScreen.jsx`

**O que mudar:**

Substituir o `AddModal` atual (que usa `handleSearch` com simulação de busca por nome) por um modal de 3 passos que reflete o fluxo real de verificação por código:

**Estado:** adicionar `step` (0/1/2), `verificationCode` (string gerada), `copied` ao estado do componente.

**Step 0** (atual handleSearch → apenas busca): input do nome + botão "Buscar" → preview do char encontrado → botão "Continuar" que avança para step 1.

**Step 1** (novo): exibir o código de verificação em mono grande + botão copiar. Instrução: "Adicione este código como comentário no seu personagem em tibia.com". Botão "Voltar" e botão "Verificar".

**Step 2** (novo): estado de sucesso com ícone checkmark, "Personagem verificado com sucesso!", botão "Fechar".

**Indicador de progresso** acima do modal: 3 círculos com linhas — mesmo padrão do `StepIndicator` do web app (pode ser renderizado inline com SVG/divs simples).

Manter intacto: grid de cards, slot dashed, badge "Principal", métricas Level/XP Hoje, seta de navegação, handleAdd().

**Design reference:** `apps/web/src/views/dashboard/characters.tsx` — fluxo de steps 0/1/2.

**Acceptance criteria:** AC7

---

## Gate

Após T1–T4:

```bash
cd apps/web && npx tsc --noEmit
```

Zero erros. Verificar visualmente no dev server:
- `/dashboard/party` — party card com 2 botões
- `/dashboard/party/[id]` — header com 4 ações (Loot Split, Ver Página Pública, visibilidade, invite)
- `/dashboard/characters` — grid de cards com slot dashed + modal de verificação funcional

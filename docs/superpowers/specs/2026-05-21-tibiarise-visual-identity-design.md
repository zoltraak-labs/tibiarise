# Especificação de Design: Nova Identidade Visual Premium para o TibiaRise

Este documento especifica a nova identidade visual do TibiaRise. A nova IDV transiciona a plataforma de um estilo visual padrão/corporativo (SaaS genérico) para uma estética **Minimalista Premium & High-Tech Glow (Midnight Iris)**, focando em alta precisão, legibilidade excepcional de estatísticas de RPG e animações interativas e fluidas.

---

## 1. Visão Geral & Objetivos Visuais
*   **Vibe Geral:** Minimalista Premium, sofisticado, místico e de alta performance.
*   **Contraste Profundo:** Substituição dos fundos cinzas/azulados comuns por um preto-índigo profundo que valoriza elementos de dados.
*   **Brilho de Alta Definição (Glow):** Utilização de tons periwinkle e lavanda em gradientes e sombras brilhantes controladas.
*   **Tipografia Cirúrgica:** Adopção de fontes geométricas ultra-modernas otimizadas para dados e números.

---

## 2. Paleta de Cores e Tokens CSS (OKLCH & Tailwind v4)

As cores serão implementadas via variáveis CSS no arquivo [globals.css](file:///C:/Users/Guih/www/tibiarise/apps/web/src/app/globals.css) utilizando a sintaxe nativa do Tailwind v4 com `@theme` directives.

### Mapeamento de Tokens:

| Token CSS | Descrição | Cor Hex | Valor OKLCH |
| :--- | :--- | :--- | :--- |
| `--background` | Fundo principal da aplicação | `#08090E` | `oklch(0.08 0.015 260)` |
| `--foreground` | Texto principal (alto contraste) | `#F1F5F9` | `oklch(0.97 0.005 260)` |
| `--card` | Fundo dos cards e contêineres | `#0E1017` | `oklch(0.12 0.018 260)` |
| `--card-foreground` | Texto interno de cards | `#F1F5F9` | `oklch(0.97 0.005 260)` |
| `--primary` | Destaque principal (Periwinkle) | `#818CF8` | `oklch(0.70 0.16 265)` |
| `--primary-foreground` | Texto sobre fundo primário | `#08090E` | `oklch(0.08 0.015 260)` |
| `--secondary` | Destaque secundário (Violeta Místico) | `#A78BFA` | `oklch(0.65 0.18 285)` |
| `--border` | Bordas ultra-finas semi-transparentes | `#1B1E2B` | `oklch(0.18 0.02 260 / 0.8)` |
| `--success` | Sucesso, lucro positivo (Verde Menta Gélido) | `#34D399` | `oklch(0.72 0.15 150)` |
| `--destructive` | Alertas, prejuízo, perigo | `#F87171` | `oklch(0.65 0.18 25)` |

---

## 3. Tipografia (Sora & Geist)

Adotaremos a combinação de duas famílias de fontes do Google Fonts e Vercel:
1.  **Sora (Headings):** Usada para títulos principais, números grandes de estatísticas, nomes de personagens na Sidebar/Header e botões premium.
2.  **Geist Sans (Sans):** Usada para a leitura geral, tabelas, descrições e interfaces utilitárias.
3.  **Geist Mono (Mono):** Usada para números estatísticos em tabelas que exigem alinhamento numérico tabular preciso.

---

## 4. Efeitos e Micro-interações Dinâmicas (Framer Motion)

### A. Efeito de Vidro Reflexivo (Interactive Glow Card)
*   **Vidro Acetinado (`.glass`):** Fundo translúcido com `backdrop-filter: blur(12px)`.
*   **Física Tilt 3D:** Pequena inclinação dos cards baseada na movimentação do mouse.
*   **Glare Effect:** Sutil brilho branco translúcido que segue a posição do cursor.
*   **Border Glow:** A borda fina do card acende sutilmente com o gradiente `--primary` → `--secondary` no estado `:hover`.

### B. Transições de Layout
*   **Framer Motion Active Tabs:** A aba ativa no menu lateral ou de navegação do painel usará o padrão `layoutId` do Framer Motion para deslizar suavemente de uma opção a outra.
*   **Page Transitions:** Transições suaves de fade-in e slide-up de 10px em todas as rotas principais.

---

## 5. Plano de Ação das Telas Principais

1.  **Sidebar & Header:**
    *   Fundo integrado e minimalista.
    *   Indicador de navegação ativo com animação física de mola (`spring`).
    *   Substituição de ícones estáticos por micro-animações de hover.
2.  **Painel Central (Dashboard / Home):**
    *   Cards de Estatísticas (XP/h, Nível, Personagens, Profit) reformulados para usar o novo visual de vidro com borda brilhante.
    *   Os gráficos do Recharts serão customizados com a nova paleta Midnight Iris, com gradientes periwinkle translúcidos na área sob as linhas.

---

## 6. Plano de Verificação

### Testes Visuais e Funcionais:
1.  **Legibilidade:** Validar taxas de contraste usando WCAG AA como guia para a paleta Midnight Iris.
2.  **Responsividade:** Garantir que os novos efeitos tridimensionais (tilt) sejam desativados automaticamente em dispositivos de toque (mobile) para economizar recursos e evitar bugs de interface.
3.  **Performance:** Garantir que o Next.js carrega as fontes locais e que não há layout shift (CLS).

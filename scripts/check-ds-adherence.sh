#!/bin/bash

# Default scope to apps/web/src
SCOPE=${1:-apps/web/src}

if [ ! -d "$SCOPE" ] && [ ! -f "$SCOPE" ]; then
  echo "Error: Scope '$SCOPE' does not exist."
  exit 1
fi

VIOLATIONS=0

# Define Regex Patterns
# 1. Disallowed fonts
FONT_REGEX="[Ss]ora|[Gg]eist|[Jj]et[Bb]rains|font-heading|font-sora|font-geist|font-jetbrains"

# 2. Off-palette colors
COLOR_REGEX="\b(text|bg|border|ring|divide|from|to|via|decoration|outline|fill|stroke|accent)-(blue|indigo|purple|violet|slate|cyan|emerald|amber|rose|pink|teal|sky|fuchsia|gold|magic|tprimary|forest)\b|--color-(gold|forest|magic|tprimary)|#3b5ba5|#5c57f2|#c9a84c|#4a7c4e|#0c0a08"

# 3. Non-DS/premium effects/shadows
EFFECT_REGEX="\bglass\b|\bglass-|shimmer|hover-lift|pulse-glow|bg-gradient-|stat-card-|badge-tier-|\bshadow\b|\bshadow-(xs|sm|md|lg|xl|2xl|premium|soft|inner|outline)\b|backdrop-blur"

# 4. DM Mono font weight restrictions
# font-mono combined with font-semibold / font-bold / font-[600] / font-[700] on the same line
MONO_WEIGHT_REGEX="font-mono.*(font-semibold|font-bold|font-\[(600|700)\])|(font-semibold|font-bold|font-\[(600|700)\]).*font-mono"

echo "Checking design system adherence in scope: $SCOPE..."

while read -r file; do
  # Check fonts
  FONT_HITS=$(grep -nE "$FONT_REGEX" "$file")
  if [ -n "$FONT_HITS" ]; then
    echo "❌ Disallowed font in $file:"
    echo "$FONT_HITS"
    VIOLATIONS=1
  fi

  # Check colors
  COLOR_HITS=$(grep -nE "$COLOR_REGEX" "$file")
  if [ -n "$COLOR_HITS" ]; then
    echo "❌ Off-palette color in $file:"
    echo "$COLOR_HITS"
    VIOLATIONS=1
  fi

  # Check effects
  EFFECT_HITS=$(grep -nE "$EFFECT_REGEX" "$file")
  if [ -n "$EFFECT_HITS" ]; then
    echo "❌ Non-DS effect or shadow in $file:"
    echo "$EFFECT_HITS"
    VIOLATIONS=1
  fi

  # Check DM Mono weight restrictions
  MONO_HITS=$(grep -nE "$MONO_WEIGHT_REGEX" "$file")
  if [ -n "$MONO_HITS" ]; then
    echo "❌ Disallowed font weight on DM Mono in $file:"
    echo "$MONO_HITS"
    VIOLATIONS=1
  fi
done < <(find "$SCOPE" -type f \( -name "*.tsx" -o -name "*.ts" -o -name "*.css" \))

if [ $VIOLATIONS -ne 0 ]; then
  echo "❌ Design system adherence check failed."
  exit 1
else
  echo "✅ Design system adherence check passed."
  exit 0
fi

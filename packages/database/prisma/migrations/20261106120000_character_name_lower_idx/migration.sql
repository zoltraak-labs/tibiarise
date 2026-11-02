-- Backs the case-insensitive name lookup in verify-character
-- (`lower("name") = lower($1)`), which would otherwise seq-scan "Character".
CREATE INDEX IF NOT EXISTS "Character_name_lower_idx" ON "Character" (lower("name"));

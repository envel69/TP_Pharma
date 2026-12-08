#!/usr/bin/env bash
# F26 · Exercice gitleaks : provoquer une fuite de secret, la détecter, la corriger.
# Travaille sur une copie du front (essai-fuite/), dans un dépôt Git d'essai. Le secret est fictif.
# Sorties des étapes 4, 5, 6 et 7 : securite/gitleaks/sorties/
set -u
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RACINE"
SORTIES="$RACINE/securite/gitleaks/sorties"
mkdir -p "$SORTIES"
GITLEAKS="ghcr.io/gitleaks/gitleaks:latest"

if ! docker info >/dev/null 2>&1; then
  echo "Docker ne répond pas : ouvrez Docker Desktop puis relancez « npm run gitleaks »."
  exit 1
fi
gitleaks() { docker run --rm -v "$RACINE/essai-fuite:/repo" "$GITLEAKS" "$@"; }
titre() { printf '\n========== %s ==========\n' "$1"; }

# 1. Préparer la copie ----------------------------------------------------------
if [ -e essai-fuite ]; then
  ANCIEN="essai-fuite.ancien-$(date +%Y%m%d-%H%M%S)"
  mv essai-fuite "$ANCIEN"
  echo "Ancienne copie déplacée dans $ANCIEN"
fi
titre "1. Préparer la copie"
mkdir essai-fuite
cp -r front/src front/index.html front/package.json front/vite.config.js essai-fuite/
cd essai-fuite
npm install --no-audit --no-fund
printf "node_modules\ndist\n" > .gitignore
git init -q
git config user.name "TP PharmaRelais"
git config user.email "tp@pharmarelais.test"
git add .
git commit -qm "départ"

# 2. Provoquer la fuite --------------------------------------------------------
titre "2. Provoquer la fuite"
echo "VITE_MEDISLOT_SECRET=mslt_7Qm2Xr9KdP4vB8nT1wZc6YhL3sJf5aGe" > .env
# Là où le front prépare les en-têtes de ses requêtes :
node -e '
const fs = require("fs");
const f = "src/api.js";
const s = fs.readFileSync(f, "utf8");
const repere = "if (corps !== undefined) entetes[\"Content-Type\"] = \"application/json\";";
if (!s.includes(repere)) { console.error("repère introuvable dans src/api.js"); process.exit(1); }
fs.writeFileSync(f, s.replace(repere, repere + "\n  entetes[\"X-MediSlot-Secret\"] = import.meta.env.VITE_MEDISLOT_SECRET;"));
'
grep -n "X-MediSlot-Secret" src/api.js
git add .
git commit -qm "ajout du secret"
npx vite build

# 3. Constater -----------------------------------------------------------------
titre "3. Constater"
grep -o "mslt_[A-Za-z0-9]*" dist/assets/*.js | tee "$SORTIES/etape-3-grep-dist.txt"
echo "--- contexte du secret dans le JavaScript compilé :" | tee -a "$SORTIES/etape-3-grep-dist.txt"
grep -o ".\{60\}mslt_[A-Za-z0-9]*.\{10\}" dist/assets/*.js | tee -a "$SORTIES/etape-3-grep-dist.txt"

# 4. Règles par défaut ---------------------------------------------------------
titre "4. Règles par défaut"
{
  echo "\$ gitleaks dir /repo/.env --redact"
  gitleaks dir /repo/.env --redact 2>&1
  echo
  echo "\$ gitleaks dir /repo/dist --redact"
  gitleaks dir /repo/dist --redact 2>&1
} | tee "$SORTIES/etape-4-regles-par-defaut.txt"

# 5. Règle MediSlot ------------------------------------------------------------
titre "5. Règle MediSlot"
cp "$RACINE/securite/gitleaks/.gitleaks.toml" .gitleaks.toml
{
  echo "\$ gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact"
  gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact 2>&1
} | tee "$SORTIES/etape-5-regle-medislot.txt"

# 6. Historique ----------------------------------------------------------------
titre "6. Historique Git"
git rm -q --cached .env
# L'énoncé écrit `echo ".env" > .gitignore` : on garde aussi node_modules et dist.
printf "node_modules\ndist\n.env\n" > .gitignore
git add .gitignore
git commit -qm "retire .env"
{
  echo "\$ git log --oneline"
  git log --oneline
  echo
  echo "\$ gitleaks git /repo -c /repo/.gitleaks.toml --redact -v"
  gitleaks git /repo -c /repo/.gitleaks.toml --redact -v 2>&1
} | tee "$SORTIES/etape-6-historique.txt"

# 7. Corriger ------------------------------------------------------------------
titre "7. Corriger"
node -e '
const fs = require("fs");
const f = "src/api.js";
fs.writeFileSync(f, fs.readFileSync(f, "utf8").split("\n").filter((l) => !l.includes("X-MediSlot-Secret")).join("\n"));
'
rm -f .env
npx vite build
{
  echo "\$ grep -c X-MediSlot-Secret src/api.js"
  grep -c "X-MediSlot-Secret" src/api.js
  echo
  echo "\$ gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact"
  gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact 2>&1
} | tee "$SORTIES/etape-7-corrige.txt"

echo
echo "Sorties enregistrées dans securite/gitleaks/sorties/."
echo "Rappel : le secret reste dans l'historique Git ; en vrai, on le révoque chez MediSlot et on en demande un nouveau."

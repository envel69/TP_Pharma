# F26 : exercice gitleaks. Provoquer une fuite de secret, la detecter, la corriger.
# Prerequis : Docker Desktop lance. Le secret est FICTIF.
# Usage (depuis C:\Users\righi\Tp_pharma) : powershell -ExecutionPolicy Bypass -File gitleaks\exercice-gitleaks.ps1
# Chaque etape ecrit sa sortie dans gitleaks\etapeN_*.txt
$racine = Split-Path -Parent $PSScriptRoot
$sorties = Join-Path $racine "gitleaks"
$essai = Join-Path $racine "essai-fuite"
$utf8 = New-Object System.Text.UTF8Encoding $false

# Lance une commande native et renvoie sa sortie (stdout + stderr) en texte brut.
function Invoke-Natif([string]$commande) { cmd /c "$commande 2>&1" }

function Write-Etape([string]$fichier, [string[]]$lignes) {
  $chemin = Join-Path $sorties $fichier
  [IO.File]::WriteAllLines($chemin, $lignes, $utf8)
  Write-Host "`n===== $fichier =====" -ForegroundColor Cyan
  $lignes | ForEach-Object { Write-Host $_ }
}

function Invoke-Gitleaks([string]$arguments) {
  Invoke-Natif "docker run --rm -v `"${essai}:/repo`" ghcr.io/gitleaks/gitleaks $arguments --redact --no-banner --no-color -v"
}

# ---- 1. Preparer la copie -------------------------------------------------
Write-Host "1. Preparation de la copie du front dans essai-fuite..." -ForegroundColor Yellow
if (Test-Path $essai) { Remove-Item -Recurse -Force $essai }
New-Item -ItemType Directory $essai | Out-Null
$front = Join-Path $racine "front"
Copy-Item -Recurse (Join-Path $front "src") $essai
Copy-Item (Join-Path $front "index.html"), (Join-Path $front "package.json"), (Join-Path $front "vite.config.js") $essai
Set-Location $essai
Invoke-Natif "npm install --no-audit --no-fund" | Out-Null
[IO.File]::WriteAllText((Join-Path $essai ".gitignore"), "node_modules`ndist`n", $utf8)
Invoke-Natif "git init -q" | Out-Null
Invoke-Natif "git config core.autocrlf false" | Out-Null
# Identite neutre, propre a ce depot d'essai : les sorties rendues ne montrent pas votre e-mail.
Invoke-Natif "git config user.name `"Binome TP`"" | Out-Null
Invoke-Natif "git config user.email `"binome@tp.test`"" | Out-Null
Invoke-Natif "git add ." | Out-Null
Invoke-Natif "git commit -qm `"depart`"" | Out-Null

# ---- 2. Provoquer la fuite ------------------------------------------------
Write-Host "2. Ajout du secret dans .env et dans src/api.js, commit, build..." -ForegroundColor Yellow
[IO.File]::WriteAllText((Join-Path $essai ".env"), "VITE_MEDISLOT_SECRET=mslt_7Qm2Xr9KdP4vB8nT1wZc6YhL3sJf5aGe`n", $utf8)
$api = Join-Path $essai "src\api.js"
$texte = [IO.File]::ReadAllText($api)
$ancre = '  if (corps !== undefined) entetes["Content-Type"] = "application/json";'
$texte = $texte.Replace($ancre, $ancre + "`n  entetes[`"X-MediSlot-Secret`"] = import.meta.env.VITE_MEDISLOT_SECRET;")
[IO.File]::WriteAllText($api, $texte, $utf8)
Invoke-Natif "git add ." | Out-Null
Invoke-Natif "git commit -qm `"ajout du secret`"" | Out-Null
Invoke-Natif "npx vite build" | Out-Null

# ---- 3. Constater ---------------------------------------------------------
$trouves = (Select-String -Path "dist\assets\*.js" -Pattern "mslt_\w+" -AllMatches).Matches | ForEach-Object { $_.Value }
$contexte = (Select-String -Path "dist\assets\*.js" -Pattern '.{40}mslt_\w+.{20}' -AllMatches).Matches | ForEach-Object { $_.Value }
Write-Etape "etape3_constater.txt" (@(
  '> Select-String -Path dist\assets\*.js -Pattern "mslt_\w+"'
) + $trouves + @("", "Ce qui entoure le secret dans le JavaScript compile :") + $contexte)

# ---- 4. Scanner avec les regles par defaut --------------------------------
Write-Etape "etape4_regles_par_defaut.txt" (@(
  "> gitleaks dir /repo/.env --redact"
) + (Invoke-Gitleaks "dir /repo/.env") + @("", "> gitleaks dir /repo/dist --redact") + (Invoke-Gitleaks "dir /repo/dist"))

# ---- 5. Regle pour les secrets MediSlot -----------------------------------
Copy-Item (Join-Path $sorties ".gitleaks.toml") (Join-Path $essai ".gitleaks.toml")
Write-Etape "etape5_regle_medislot.txt" (@(
  "> gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact"
) + (Invoke-Gitleaks "dir /repo/dist -c /repo/.gitleaks.toml"))

# ---- 6. Verifier l'historique ---------------------------------------------
Invoke-Natif "git rm -q --cached .env" | Out-Null
[IO.File]::AppendAllText((Join-Path $essai ".gitignore"), ".env`n", $utf8)
Invoke-Natif "git add .gitignore .gitleaks.toml" | Out-Null
Invoke-Natif "git commit -qm `"retire .env`"" | Out-Null
Write-Etape "etape6_historique.txt" (@(
  "> git log --oneline"
) + (Invoke-Natif "git log --oneline") + @("", "> gitleaks git /repo -c /repo/.gitleaks.toml --redact") + (Invoke-Gitleaks "git /repo -c /repo/.gitleaks.toml"))

# ---- 7. Corriger ----------------------------------------------------------
$texte = [IO.File]::ReadAllText($api)
$texte = ($texte -split "`n" | Where-Object { $_ -notmatch "X-MediSlot-Secret" }) -join "`n"
[IO.File]::WriteAllText($api, $texte, $utf8)
Remove-Item (Join-Path $essai ".env")
Remove-Item -Recurse -Force (Join-Path $essai "dist")
Invoke-Natif "npx vite build" | Out-Null
Invoke-Natif "git add -A" | Out-Null
Invoke-Natif "git commit -qm `"retire le secret du front`"" | Out-Null
$restes = (Select-String -Path "dist\assets\*.js" -Pattern "mslt_\w+" -AllMatches).Matches | ForEach-Object { $_.Value }
Write-Etape "etape7_correction.txt" (@(
  "> Select-String -Path src\api.js -Pattern X-MediSlot",
  $(if (Select-String -Path "src\api.js" -Pattern "X-MediSlot" -Quiet) { "encore present" } else { "(aucune occurrence)" }),
  "> Select-String -Path dist\assets\*.js -Pattern `"mslt_\w+`"",
  $(if ($restes) { $restes } else { "(aucune occurrence)" }),
  "",
  "> gitleaks dir /repo/dist -c /repo/.gitleaks.toml --redact"
) + (Invoke-Gitleaks "dir /repo/dist -c /repo/.gitleaks.toml"))

# ---- Controle final : le front livre ---------------------------------------
Set-Location $front
Invoke-Natif "npx vite build" | Out-Null
$frontDocker = "docker run --rm -v `"${racine}:/repo`" ghcr.io/gitleaks/gitleaks"
Write-Etape "scan_front_livre.txt" (@(
  "> gitleaks dir /repo/front/dist -c /repo/gitleaks/.gitleaks.toml --redact"
) + (Invoke-Natif "$frontDocker dir /repo/front/dist -c /repo/gitleaks/.gitleaks.toml --redact --no-banner --no-color -v") + @(
  "", "> gitleaks dir /repo/front/src -c /repo/gitleaks/.gitleaks.toml --redact"
) + (Invoke-Natif "$frontDocker dir /repo/front/src -c /repo/gitleaks/.gitleaks.toml --redact --no-banner --no-color -v"))

Set-Location $racine
Write-Host "`nTermine. Sorties dans le dossier gitleaks\." -ForegroundColor Green

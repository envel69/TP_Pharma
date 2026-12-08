# F25 : scan OWASP ZAP du contrat du comptoir.
# Prérequis : Docker Desktop lancé, et dans un autre terminal : npm run mock:comptoir:zap
# Usage (depuis C:\Users\righi\Tp_pharma) : powershell -ExecutionPolicy Bypass -File zap\scan-zap.ps1
$racine = Split-Path -Parent $PSScriptRoot
Set-Location $racine

docker run --rm -v "${racine}:/zap/wrk:rw" -t zaproxy/zap-stable zap-api-scan.py `
  -f openapi `
  -t /zap/wrk/pharmarelais-comptoir.openapi.json `
  -O http://host.docker.internal:4010 `
  -r zap/rapport_zap.html `
  -J zap/rapport_zap.json `
  -z "-config replacer.full_list(0).description=session -config replacer.full_list(0).enabled=true -config replacer.full_list(0).matchtype=REQ_HEADER -config replacer.full_list(0).matchstr=Cookie -config replacer.full_list(0).regex=false -config replacer.full_list(0).replacement=SESSION=essai"

# Code de sortie de zap-api-scan.py : 0 = rien, 1 = au moins un FAIL, 2 = seulement des WARN.
"Code de sortie ZAP : $LASTEXITCODE (0 = rien, 1 = au moins un FAIL, 2 = avertissements seulement)"

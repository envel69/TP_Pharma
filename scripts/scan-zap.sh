#!/usr/bin/env bash
# F25 · Scanne le contrat du comptoir avec OWASP ZAP (Docker).
# Lance Prism sur toutes les interfaces, scanne, puis l'arrête.
# Rapport : securite/zap/rapport_zap.html ; sortie console : securite/zap/sortie-zap.txt
set -u
cd "$(dirname "$0")/.."

if ! docker info >/dev/null 2>&1; then
  echo "Docker ne répond pas : ouvrez Docker Desktop puis relancez « npm run zap »."
  exit 1
fi

mkdir -p securite/zap
echo "→ Prism (comptoir) sur 0.0.0.0:4010"
npx prism mock -h 0.0.0.0 -p 4010 pharmarelais-comptoir.openapi.json > securite/zap/prism.log 2>&1 &
PRISM=$!
trap 'kill $PRISM 2>/dev/null' EXIT

for _ in $(seq 1 30); do
  curl -s -o /dev/null http://127.0.0.1:4010/api/comptoir/moi && break
  sleep 1
done

echo "→ Scan ZAP (quelques minutes)"
docker run --rm \
  --add-host=host.docker.internal:host-gateway \
  -v "$PWD:/zap/wrk:rw" -t zaproxy/zap-stable \
  zap-api-scan.py -f openapi \
  -t /zap/wrk/pharmarelais-comptoir.openapi.json \
  -O http://host.docker.internal:4010 \
  -r rapport_zap.html \
  -z "-config replacer.full_list(0).description=session \
      -config replacer.full_list(0).enabled=true \
      -config replacer.full_list(0).matchtype=REQ_HEADER \
      -config replacer.full_list(0).matchstr=Cookie \
      -config replacer.full_list(0).regex=false \
      -config replacer.full_list(0).replacement=SESSION=essai" \
  | tee securite/zap/sortie-zap.txt
# zap-api-scan.py sort en code 2 dès qu'il y a des avertissements : ce n'est pas une panne.

mv -f rapport_zap.html securite/zap/rapport_zap.html 2>/dev/null
echo
echo "Rapport : securite/zap/rapport_zap.html"
echo "Complétez securite/zap/explication-alertes.md avec les alertes réellement obtenues."

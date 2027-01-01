#!/bin/sh
# Lancé par Vercel (vercel.json) : Connect, plus les applis servies par le même projet, chacune dans dist/<appli>.
# Ici plutôt que dans vercel.json, où une commande ne peut pas dépasser 256 caractères.
set -e
cd "$(dirname "$0")"
npm run build
for appli in remote transports; do
  npm --prefix "../$appli" ci --include=dev
  npm --prefix "../$appli" run build
  cp -r "../$appli/dist" "dist/$appli"
done

#!/usr/bin/env bash
# Turn the 2-app starter group into the real 15-app group.
# Run this AFTER raising the microfrontends project limit on the team
# (dashboard -> Settings -> Microfrontends, or the upgrade prompt on the
# interactive `vercel microfrontends create-group`).
set -euo pipefail
cd "$(dirname "$0")/.."

GROUP=coderkids
KIDS=(audrey-j braden-p bridger-b bryce-c claire-c ella-u henrik-f jay-b kaia-n lily-l niam-s oliver-s sarah-f)

echo "== putting the full routing table in place"
cp microfrontends.full.json microfrontends.json

for kid in "${KIDS[@]}"; do
  echo "== adding coderkids-$kid at /$kid"
  ( cd "$kid" && printf 'y\n' | npx --yes vercel@latest microfrontends add-to-group --group "$GROUP" --default-route "/$kid" )
done

echo "== deploying the hub with the full routing table"
npx --yes vercel@latest deploy --prod --yes

echo
echo "done. check every route:"
npx --yes vercel@latest microfrontends inspect-group --group "$GROUP" --format json | head -40
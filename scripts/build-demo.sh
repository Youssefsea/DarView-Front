#!/usr/bin/env bash
# Builds the backend-less static demo into ./out. Env-flagged (NEXT_PUBLIC_DEMO=1); the normal build is unaffected.
# Static export needs generateStaticParams on dynamic routes, so wrappers are generated temporarily and removed afterwards.
# usage: [NEXT_PUBLIC_BASE_PATH=/sub] bash scripts/build-demo.sh
set -e
cd "$(dirname "$0")/.."
ROUTES=('tour/[id]' 'properties/[id]' 'dashboard/listings/[id]' 'dashboard/listings/[id]/tour')
restore() {
  for d in "${ROUTES[@]}"; do [ -f "src/app/$d/Client.tsx" ] && mv "src/app/$d/Client.tsx" "src/app/$d/page.tsx"; done
  rm -rf public/demo-assets
  # the demo build would overwrite .next (what `next start` serves): stash + restore it
  rm -rf .next
  [ -d .next-stash ] && mv .next-stash .next
}
trap restore EXIT
mkdir -p public/demo-assets && cp tools/mock-api/assets/pano_*.jpg tools/mock-api/assets/photo_*.jpg public/demo-assets/
for d in "${ROUTES[@]}"; do
  mv "src/app/$d/page.tsx" "src/app/$d/Client.tsx"
  cat > "src/app/$d/page.tsx" <<'EOT'
import Client from './Client';
// Pool of pre-rendered ids: lets the static demo open seeded listings and ones created in the demo (demo-N).
export function generateStaticParams() { return Array.from({ length: 40 }, (_, i) => ({ id: `demo-${i + 1}` })); }
export default function Page() { return <Client />; }
EOT
done
rm -rf out
[ -d .next ] && mv .next .next-stash
NEXT_PUBLIC_DEMO=1 npx next build
echo "Demo site in ./out (serve with: npx serve out)"
touch out/.nojekyll  # GitHub Pages: without this Jekyll drops the _next/ folder

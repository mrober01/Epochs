#!/usr/bin/env bash
# Publish the current commit: dev repo, public snapshot, website, downloadable file.
# Usage: tools/release.sh "Short title" notes.md     (version comes from package.json; commit and test first)
set -euo pipefail
cd "$(dirname "$0")/.."; TITLE="${1:?title}"; NOTES="$(realpath "${2:?notes file}")"
OWNER=mrober01; REPO=Epochs; DEV=EpochsDev; SITE="https://$OWNER.github.io/$REPO/"; V="$(node -p "require('./package.json').version")"
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first"; exit 1; }
gh release view "v$V" -R "$OWNER/$REPO" >/dev/null 2>&1 && { echo "v$V is already released: raise the version in package.json"; exit 1; }
npm run build; git push origin main
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
anon() { git -C "$1" config user.name EPOCHS; git -C "$1" config user.email epochs@users.noreply.github.com; }
# public source snapshot (planning notes stay private)
git init -q -b main "$T/pub"; anon "$T/pub"; git -C "$T/pub" remote add origin "https://github.com/$OWNER/$REPO.git"
if git -C "$T/pub" fetch -q origin main 2>/dev/null; then git -C "$T/pub" reset -q --soft FETCH_HEAD; fi
git archive HEAD | tar -x -C "$T/pub"; rm -rf "$T/pub"/{PLAN.md,video,CLAUDE.md,AGENTS.md}; cp dist/Epochs.html "$T/pub/dist/"
git -C "$T/pub" add -A; git -C "$T/pub" commit -qm "EPOCHS $V: $TITLE" --allow-empty; git -C "$T/pub" push -q origin main
# website
git init -q -b gh-pages "$T/web"; anon "$T/web"; git -C "$T/web" remote add origin "https://github.com/$OWNER/$REPO.git"
if git -C "$T/web" fetch -q origin gh-pages 2>/dev/null; then git -C "$T/web" reset -q --soft FETCH_HEAD; fi
cp -r dist/site/. "$T/web/"; git -C "$T/web" add -A; git -C "$T/web" commit -qm "Play page: EPOCHS $V" --allow-empty; git -C "$T/web" push -q origin gh-pages
# release with the offline file
{ echo "**▶ Play:** $SITE (installed app updates itself) · **⬇ Offline copy:** \`Epochs.html\` below."; echo; cat "$NOTES"; } > "$T/body.md"
gh release create "v$V" dist/Epochs.html -R "$OWNER/$REPO" --target main --title "EPOCHS v$V: $TITLE" --notes-file "$T/body.md"
echo "Released $V: $SITE"

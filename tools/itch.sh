#!/usr/bin/env bash
# Pack the game for itch.io: what the site serves, as a zip with index.html at the top.
# See "itch.io" in docs/code.md.
#
#   tools/itch.sh                  # writes dist/throme-itch.zip from the last commit
#   tools/itch.sh --push [COMMIT]  # and puts it on itch.io (deploy/deploy.sh does this)
#   tools/itch.sh --check          # only whether a push could work: butler is here, and logged in
#
# It packs a commit, so nothing that is not committed gets in.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
TARGET="${TARGET:-dougsparling/throme:html5}"  # user/game:channel
CREDS="$HOME/Library/Application Support/itch/butler_creds"  # where `butler login` leaves them on a Mac
out=dist/throme-itch.zip

die() { echo "$*" >&2; exit 1; }
check() {
  command -v butler >/dev/null || die "butler is not installed: https://itch.io/docs/butler/installing.html"
  [[ -n "${BUTLER_API_KEY:-}" || -s "$CREDS" ]] || die "butler is not logged in to itch.io: butler login"
}

case "${1:-}" in
  --check) check; exit 0 ;;
  --push) check; commit="${2:-HEAD}" ;;
  "") commit=HEAD ;;
  *) die "usage: tools/itch.sh [--push [COMMIT] | --check]" ;;
esac
tag="$(git rev-parse --short=12 "$commit^{commit}")"
mkdir -p dist
git archive --format=zip --output="$out" "$tag" index.html src assets LICENSE LICENSE-CC-BY-NC-SA-4.0.txt NOTICE.md
echo "$out: commit $tag, $(unzip -Z1 "$out" | grep -vc '/$') files, $(du -h "$out" | cut -f1)"
if [[ "${1:-}" == --push ]]; then butler push "$out" "$TARGET" --userversion "$tag"; fi

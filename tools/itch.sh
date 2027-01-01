#!/usr/bin/env bash
# Pack the game for itch.io: what the site serves, as a zip with index.html at the top.
# See "itch.io" in docs/code.md.
#
#   tools/itch.sh    # writes dist/throme-itch.zip
#
# It packs the last commit, so nothing that is not committed gets in.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
out=dist/throme-itch.zip
mkdir -p dist
git archive --format=zip --output="$out" HEAD index.html src assets LICENSE LICENSE-CC-BY-NC-SA-4.0.txt NOTICE.md
echo "$out: commit $(git rev-parse --short=12 HEAD), $(unzip -Z1 "$out" | grep -vc '/$') files, $(du -h "$out" | cut -f1)"

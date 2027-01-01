#!/usr/bin/env bash
# Put main on https://throme.cyberdeck.dev. See "Deploying" in docs/code.md.
#
#   deploy/deploy.sh [--skip-tests]
#
# It then puts the same commit on itch.io (tools/itch.sh); ITCH=no leaves that out.
#
# REGISTRY is where this machine pushes images. The cluster pulls the same ones from
# localhost:32000 (deploy/k8s/kustomization.yaml).
# If Docker cannot reach it over the local network, go through SSH:
#   ssh -fN -L 46500:127.0.0.1:32000 SERVER
#   REGISTRY=host.docker.internal:46500 deploy/deploy.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
REGISTRY="${REGISTRY:-registry.local:32000}"
REMOTE="${REMOTE:-gitea}"   # the one Argo CD follows
MIRROR="${MIRROR:-github}"  # gets the same main once the site is serving it
SITE="${SITE:-https://throme.cyberdeck.dev}"
ITCH="${ITCH:-yes}"
KUSTOMIZATION=deploy/k8s/kustomization.yaml

die() { echo "$*" >&2; exit 1; }
[[ "${1:-}" == "" || "${1:-}" == --skip-tests ]] || die "usage: deploy/deploy.sh [--skip-tests]"
[[ "$(git branch --show-current)" == main ]] || die "not on main"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || die "there are changes that are not committed"
[[ -z "$(git ls-files --others --exclude-standard -- index.html src assets deploy)" ]] || die "there are new files that are not committed"
[[ "$ITCH" == no ]] || tools/itch.sh --check || die "nothing has been deployed (ITCH=no deploys without itch.io)"
git fetch --quiet "$REMOTE" main
git merge-base --is-ancestor "$REMOTE/main" HEAD || die "$REMOTE has commits that are not here: rebase first"

[[ "${1:-}" == --skip-tests ]] || npm test

tag="$(git rev-parse --short=12 HEAD)"
image="$REGISTRY/throme:$tag"
# The registry is HTTP only; the exception is for this push alone.
docker buildx build --platform linux/amd64 --build-arg REVISION="$tag" --tag "$image" \
  --output type=registry,registry.insecure=true .

sed -i.bak -E "s/^( *newTag: ).*/\1\"$tag\"/" "$KUSTOMIZATION" && rm "$KUSTOMIZATION.bak"
grep -q "newTag: \"$tag\"" "$KUSTOMIZATION" || die "could not set the tag in $KUSTOMIZATION"
git commit --quiet --message "Deploy $tag" -- "$KUSTOMIZATION"
git push "$REMOTE" main

echo "waiting for Argo CD (it looks every few minutes)"
for _ in $(seq 60); do
  if [[ "$(curl -fsS -m 10 "$SITE/version.txt" 2>/dev/null)" == "$tag" ]]; then
    echo "$SITE is serving $tag"
    git push "$MIRROR" main || die "the site is up to date, but $MIRROR is not: git push $MIRROR main"
    [[ "$ITCH" == no ]] || tools/itch.sh --push "$tag" || die "the site is up to date, but itch.io is not: tools/itch.sh --push $tag"
    exit 0
  fi
  sleep 10
done
die "$SITE is not serving $tag after 10 minutes: look at the throme app in Argo CD"

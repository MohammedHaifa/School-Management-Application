#!/usr/bin/env bash
# Vercel "Ignored Build Step" helper.
#
# Semantics (Vercel):
#   exit 0  → skip / cancel this build
#   exit 1  → continue with the build
#
# Allowed auto-deploy branches (keep in sync with docs/deployments.md):
#   - staging  (test-data projects: edzul-tenant, edzul-company)
#   - prod     (live projects: edzul-tenant-prod, edzul-company-prod)
#
# Each Vercel project also has a dashboard ignore step that locks it to one branch.
# This repo file must allow both so a staging → prod merge does not block live deploys.
#
# Dashboard one-liners:
#   staging projects: if [ "$VERCEL_GIT_COMMIT_REF" = "staging" ]; then exit 1; else exit 0; fi
#   prod projects:    if [ "$VERCEL_GIT_COMMIT_REF" = "prod" ]; then exit 1; else exit 0; fi
#
# Or once this file is on the branch being built:
#   bash scripts/vercel-ignore-build.sh

set -euo pipefail

BRANCH="${VERCEL_GIT_COMMIT_REF:-}"

case "$BRANCH" in
  staging|prod)
    echo "vercel-ignore-build: branch '$BRANCH' is allow-listed → continue build"
    exit 1
    ;;
  *)
    echo "vercel-ignore-build: branch '${BRANCH:-unknown}' is not allow-listed → skip build"
    exit 0
    ;;
esac

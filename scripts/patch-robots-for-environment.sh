#!/bin/bash
# Patches robots.txt and <meta name="robots"> for non-production environments
# to prevent search engine indexing of sandbox/beta deployments.
#
# Usage: ./scripts/patch-robots-for-environment.sh <namespace>
#
# Must be run AFTER the build step, before S3 sync.
# FRONTEND_BUILD_DIR and JOIN_PAGE_BUILD_DIR override the build directories (used by the tests).

set -euo pipefail

NAMESPACE="${1:?Usage: patch-robots-for-environment.sh <namespace>}"

FRONTEND_BUILD="${FRONTEND_BUILD_DIR:-frontend/src/build/web}"
JOIN_PAGE_BUILD="${JOIN_PAGE_BUILD_DIR:-join_page/dist/train-with-joe-join/browser}"

if [ "${NAMESPACE}" = "production" ]; then
  echo "✅ Production environment — keeping robots.txt as-is (indexing allowed)"
  exit 0
fi

echo "🚫 Non-production environment (${NAMESPACE}) — blocking search engine indexing"

# --- Patch robots.txt ---
NOINDEX_ROBOTS="User-agent: *
Disallow: /"

for BUILD_DIR in "${FRONTEND_BUILD}" "${JOIN_PAGE_BUILD}"; do
  ROBOTS_FILE="${BUILD_DIR}/robots.txt"
  if [ -d "${BUILD_DIR}" ]; then
    echo "${NOINDEX_ROBOTS}" > "${ROBOTS_FILE}"
    echo "  ✅ Patched ${ROBOTS_FILE}"
  else
    echo "  ⚠️  Build directory not found: ${BUILD_DIR}"
  fi
done

# --- Remove sitemap.xml and llms.txt (no point exposing them for non-production) ---
for BUILD_DIR in "${FRONTEND_BUILD}" "${JOIN_PAGE_BUILD}"; do
  for EXTRA_FILE in sitemap.xml llms.txt; do
    TARGET_FILE="${BUILD_DIR}/${EXTRA_FILE}"
    if [ -f "${TARGET_FILE}" ]; then
      rm -f "${TARGET_FILE}"
      echo "  ✅ Removed ${TARGET_FILE}"
    fi
  done
done

# --- Patch <meta name="robots"> in every prerendered HTML file ---
# Prerendering writes one file per route (index.html, privacy/index.html, ...), so the
# root index.html alone is not enough. Matches "index, follow" and "index,follow".
PATCHED_COUNT=0
for BUILD_DIR in "${FRONTEND_BUILD}" "${JOIN_PAGE_BUILD}"; do
  if [ ! -d "${BUILD_DIR}" ]; then
    continue
  fi
  while IFS= read -r -d '' HTML_FILE; do
    sed -i.bak -E \
      -e 's#<meta name="robots" content="index, ?follow">#<meta name="robots" content="noindex, nofollow">#g' \
      "${HTML_FILE}"
    rm -f "${HTML_FILE}.bak"
    PATCHED_COUNT=$((PATCHED_COUNT + 1))
  done < <(find "${BUILD_DIR}" -type f -name '*.html' -print0)
done
echo "  ✅ Checked meta robots in ${PATCHED_COUNT} HTML files"

echo "✅ Non-production SEO blocking applied for namespace=${NAMESPACE}"

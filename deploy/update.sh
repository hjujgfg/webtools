#!/usr/bin/env bash
set -euo pipefail

# Pull latest changes and redeploy webtools via deploy/setup.sh.
# Intended for automated push deploys (e.g. GitHub Actions over SSH) or manual runs.
#
# Usage:
#   ./deploy/update.sh [branch]   # defaults to DEPLOY_BRANCH or "main"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
BRANCH="${1:-${DEPLOY_BRANCH:-main}}"
LOCK_FILE="/tmp/webtools-deploy-${USER}.lock"

# Services and ports to smoke-check after restart (service_name:port)
CHECKS=(
    "webtools-landing:3000"
    "webtools-webtools:3001"
)

# Prevent overlapping deploys if two pushes arrive back-to-back.
if command -v flock >/dev/null 2>&1; then
    exec 9>"${LOCK_FILE}"
    echo "==> Acquiring deploy lock (${LOCK_FILE})"
    flock --timeout 180 9
fi

# Non-interactive SSH shells often lack XDG_RUNTIME_DIR / DBUS_SESSION_BUS_ADDRESS,
# which systemctl --user needs to talk to the user systemd instance.
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
export DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-unix:path=${XDG_RUNTIME_DIR}/bus}"

cd "${PROJECT_ROOT}"

PREV_SHA="$(git rev-parse --short HEAD)"
echo "==> Updating ${PROJECT_ROOT} on branch '${BRANCH}' (current: ${PREV_SHA})"

git fetch origin "${BRANCH}"
git pull --ff-only origin "${BRANCH}"

NEW_SHA="$(git rev-parse --short HEAD)"
echo "==> Now at commit ${NEW_SHA}"

"${SCRIPT_DIR}/setup.sh" --install-service

# Smoke-check each app over loopback.
for check_info in "${CHECKS[@]}"; do
    IFS=":" read -r SERVICE_NAME PORT <<< "${check_info}"
    HEALTH_URL="http://127.0.0.1:${PORT}/"
    echo "==> Verifying ${SERVICE_NAME} at ${HEALTH_URL}"

    ok=false
    for attempt in $(seq 1 15); do
        if curl -fsS --max-time 2 "${HEALTH_URL}" >/dev/null 2>&1; then
            ok=true
            break
        fi
        sleep 1
    done

    if [[ "${ok}" != true ]]; then
        echo "Error: Health check failed for ${SERVICE_NAME} at ${HEALTH_URL} after 15 attempts." >&2
        echo "==> Recent logs for ${SERVICE_NAME}:" >&2
        journalctl --user -u "${SERVICE_NAME}" --no-pager -n 30 >&2 || true
        exit 1
    fi
done

echo "==> Deploy succeeded (${PREV_SHA} -> ${NEW_SHA})"

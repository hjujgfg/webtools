#!/usr/bin/env bash
set -euo pipefail

# Host setup & build script for webtools monorepo (systemd user services).
# Usage:
#   ./deploy/setup.sh                    # install deps, build apps, render unit files
#   ./deploy/setup.sh --install-service  # also install, enable, and (re)start systemd --user services

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TEMPLATE_FILE="${SCRIPT_DIR}/webtools.service.template"
USER_SYSTEMD_DIR="${XDG_CONFIG_HOME:-${HOME}/.config}/systemd/user"

# App configurations: name:dir:port
APPS=(
    "landing:landing:3000"
    "webtools:webtools:3001"
)

INSTALL_SERVICE=false
NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
NPM_BIN="${NPM_BIN:-$(command -v npm || true)}"

while [[ $# -gt 0 ]]; do
    case "$1" in
        --install-service)
            INSTALL_SERVICE=true
            shift
            ;;
        -h|--help)
            sed -n '3,7p' "$0"
            exit 0
            ;;
        *)
            echo "Unknown option: $1" >&2
            exit 1
            ;;
    esac
done

echo "==> Project root: ${PROJECT_ROOT}"

# 1. Verify Node.js (>= 20) and npm
if [[ -z "${NODE_BIN}" || ! -x "${NODE_BIN}" ]]; then
    echo "Error: node not found in PATH." >&2
    exit 1
fi
if [[ -z "${NPM_BIN}" || ! -x "${NPM_BIN}" ]]; then
    echo "Error: npm not found in PATH." >&2
    exit 1
fi

"${NODE_BIN}" -e '
const major = Number(process.versions.node.split(".")[0]);
if (major < 20) {
  console.error(`Node.js >= 20 required, found ${process.versions.node}`);
  process.exit(1);
}
'

# 2. Install dependencies and build all apps
cd "${PROJECT_ROOT}"
echo "==> Installing dependencies (npm ci)"
"${NPM_BIN}" ci

echo "==> Building all workspaces (npm run build:all)"
"${NPM_BIN}" run build:all

# 3. Render systemd user units from template
for app_info in "${APPS[@]}"; do
    IFS=":" read -r NAME DIR PORT <<< "${app_info}"
    SERVICE_NAME="webtools-${NAME}.service"
    RENDERED_UNIT="${SCRIPT_DIR}/${SERVICE_NAME}"

    echo "==> Rendering ${RENDERED_UNIT} (port ${PORT})"
    sed -e "s|{{APP_NAME}}|${NAME}|g" \
        -e "s|{{PROJECT_ROOT}}|${PROJECT_ROOT}|g" \
        -e "s|{{APP_DIR}}|${DIR}|g" \
        -e "s|{{PORT}}|${PORT}|g" \
        -e "s|{{NODE_BIN}}|${NODE_BIN}|g" \
        "${TEMPLATE_FILE}" > "${RENDERED_UNIT}"
done

# 4. Optionally install & (re)start systemd user services
if [[ "${INSTALL_SERVICE}" == true ]]; then
    mkdir -p "${USER_SYSTEMD_DIR}"

    for app_info in "${APPS[@]}"; do
        IFS=":" read -r NAME DIR PORT <<< "${app_info}"
        SERVICE_NAME="webtools-${NAME}.service"
        RENDERED_UNIT="${SCRIPT_DIR}/${SERVICE_NAME}"
        UNIT_DEST="${USER_SYSTEMD_DIR}/${SERVICE_NAME}"

        echo "==> Installing ${UNIT_DEST}"
        install -m 644 "${RENDERED_UNIT}" "${UNIT_DEST}"
    done

    systemctl --user daemon-reload

    for app_info in "${APPS[@]}"; do
        IFS=":" read -r NAME DIR PORT <<< "${app_info}"
        SERVICE_NAME="webtools-${NAME}.service"

        echo "==> Enabling and restarting ${SERVICE_NAME}"
        systemctl --user enable "${SERVICE_NAME}"
        systemctl --user restart "${SERVICE_NAME}"
        systemctl --user --no-pager status "${SERVICE_NAME}" || true
    done

    if command -v loginctl >/dev/null 2>&1; then
        LINGER="$(loginctl show-user "${USER}" -p Linger --value 2>/dev/null || true)"
        if [[ "${LINGER}" != "yes" ]]; then
            echo ""
            echo "NOTE: User lingering is disabled — services will stop when you log out."
            echo "      To keep them running at boot / after logout, run once:"
            echo "        sudo loginctl enable-linger ${USER}"
        fi
    fi
else
    echo ""
    echo "Setup complete. To install and start the systemd user services:"
    echo "  ./deploy/setup.sh --install-service"
fi

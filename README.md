# Webtools Monorepo

A modular suite of web utilities and landing pages built with Svelte 5 and SvelteKit.

## Project Structure

This project is organized as a monorepo using npm workspaces:

- `apps/`
  - `landing/`: The main entry point for `mydomain.com`. A minimalist stub featuring the ASCII screensaver.
  - `webtools/`: The utility suite for `tools.mydomain.com` (Focus Timer, ASCII Screensaver, etc.).
- `packages/`
  - `shared/`: Common logic and components shared across applications (e.g., the ASCII generation engine).

## Getting Started

### Prerequisites

- Node.js (v20 or higher recommended)
- npm

### Installation

Install all dependencies for the entire monorepo from the root directory:

```bash
npm install
```

### Development

To run a specific application in development mode:

```bash
# Start Webtools
npm run dev:webtools

# Start Landing Page
npm run dev:landing
```

Alternatively, you can run commands directly within a workspace:
```bash
npm run dev -w apps/webtools
```

### Building for Production

To build all applications and packages:

```bash
npm run build:all
```

To build a specific app:
```bash
npm run build -w apps/landing
```

The output will be generated in the respective `.svelte-kit/output` directories within each app folder.

## Adding New Tools or Apps

1. **New Tool in Webtools**: Add a new route in `apps/webtools/src/routes/[tool-name]`.
2. **New Shared Logic**: Add your logic to `packages/shared/src/lib` and export it in `packages/shared/package.json`.
3. **New Subdomain App**: Create a new directory in `apps/`, initialize a SvelteKit project, and add `"@webtools/shared": "*"` to its dependencies.

## Deployment (Linux + systemd user services)

Both apps run as `systemd --user` services (`webtools-landing.service` on port `3000` and `webtools-webtools.service` on port `3001`), behind Caddy:

```caddy
hjujgfg.scot {
    reverse_proxy 127.0.0.1:3000 # Landing Page process
}

tools.hjujgfg.scot {
    reverse_proxy 127.0.0.1:3001 # Webtools process
}
```

### Initial Host Setup

```bash
./deploy/setup.sh --install-service
```

To keep the user services running after logout / across reboots, run once:

```bash
sudo loginctl enable-linger "$USER"
```

If you previously installed the old system-level units in `/etc/systemd/system/`, stop and remove them once before starting the user services so ports `3000`/`3001` don't conflict:

```bash
sudo systemctl disable --now webtools-landing.service webtools-webtools.service
sudo rm -f /etc/systemd/system/webtools-landing.service /etc/systemd/system/webtools-webtools.service
sudo systemctl daemon-reload
```

Logs: `journalctl --user -u webtools-webtools -f` (or `webtools-landing`).
Manual redeploy: `./deploy/update.sh` (pulls `main`, rebuilds, restarts both services, and smoke-checks both ports).

### Automated Push Deploy (GitHub Actions)

Pushing to `main` runs typechecking (`npm run check:all`) and production builds (`npm run build:all`) in `.github/workflows/deploy.yml`, then deploys via SSH by invoking `deploy/update.sh`.

One-time setup:

1. **Generate a dedicated deploy key** (no passphrase):
   ```bash
   ssh-keygen -t ed25519 -C "webtools-deploy" -f ~/.ssh/webtools_deploy -N ""
   ```
2. **Restrict the public key on the host** in `~/.ssh/authorized_keys` so it can only run `deploy/update.sh`:
   ```text
   command="/home/hjujgfg/projects/webtools/deploy/update.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ssh-ed25519 AAAA... webtools-deploy
   ```
3. **Add repository Secrets** in GitHub (*Settings → Secrets and variables → Actions*):
   - `DEPLOY_HOST` — host IP or domain
   - `DEPLOY_USER` — Linux username on the host
   - `DEPLOY_SSH_KEY` — contents of `~/.ssh/webtools_deploy` (private key)
   - `DEPLOY_PORT` *(optional)* — SSH port if not `22`
   - `DEPLOY_SSH_KNOWN_HOSTS` *(optional)* — output of `ssh-keyscan -H <host>` to pin the host key
4. *(Optional)* Add repository **Variable** `DEPLOY_APP_DIR` if the repo is not at `~/projects/webtools` (only needed if you don't use `command="..."` in `authorized_keys`).

## Maintenance

- **Adding Dependencies**: Always add dependencies at the workspace level where they are needed (e.g., `npm install lucide-svelte -w apps/webtools`).
- **Shared Package**: If you modify `@webtools/shared`, you may need to restart the dev server of the consuming apps to pick up type changes.


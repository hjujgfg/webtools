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

## Deployment Strategy (Caddy)

This monorepo is designed to be served behind a reverse proxy like Caddy:

```caddy
mydomain.com {
    reverse_proxy localhost:3000 # Landing Page process
}

tools.mydomain.com {
    reverse_proxy localhost:3001 # Webtools process
}
```

## Maintenance

- **Adding Dependencies**: Always add dependencies at the workspace level where they are needed (e.g., `npm install lucide-svelte -w apps/webtools`).
- **Shared Package**: If you modify `@webtools/shared`, you may need to restart the dev server of the consuming apps to pick up type changes.

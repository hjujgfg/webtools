# Webtools

A modular suite of utility applications built to streamline daily tasks. This repository is an evolving collection of tools designed for productivity and efficiency, currently centered around a high-precision focus timer.

## 🛠️ Current Tools

### Focus Timer (`/timer`)
A polished, keyboard-centric Pomodoro-style timer for deep work sessions.
- **Session Tracking:** Set custom topics and durations for your focus blocks.
- **Overtime Mode:** Automatically tracks how long you've gone past your goal.
- **Keyboard Optimized:** Full shortcut support (`Enter` to jump/start, `Space` to pause, `r` to reset).
- **Visual Feedback:** Animated "caution stripe" progress bar that shifts state based on activity.

## 🚀 The Vision
This project is a work-in-progress. The goal is to build a comprehensive suite of "daily drivers"—small, fast, and reliable web tools that solve specific recurring problems without the bloat of larger platforms. 

**Upcoming tools may include:**
- Unit converters & formatters
- Code snippet managers
- Quick-math utilities
- JSON/Data transformers

## 💻 Tech Stack

- **Framework:** [SvelteKit 5](https://svelte.dev/) (utilizing Runes for reactive state)
- **Styling:** [Tailwind CSS 4](https://tailwindcss.com/)
- **Components:** [Bits UI](https://www.bits-ui.com/) (Radix UI primitives for Svelte)
- **Icons:** [Remix Icon](https://remixicon.com/)
- **Runtime:** [Vite](https://vitejs.dev/)

## 🛠️ Development

### Setup
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```

### Build for Production
```bash
npm run build
```

## 🌐 Deployment (Production)

The current deployment process is handled manually on the production server.

1. **Pull the latest changes:**
   ```bash
   git pull origin main
   ```
2. **Install dependencies (if needed):**
   ```bash
   npm ci
   ```
3. **Rebuild the application:**
   ```bash
   npm run build
   ```
4. **Restart the systemd service:**
   ```bash
   sudo systemctl restart webtools.service
   ```

---
*Built with SvelteKit 5.*

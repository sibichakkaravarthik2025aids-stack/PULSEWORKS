# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

# PulseWorks

PulseWorks is a React/Vite task workspace with local demo mode and an Express/MongoDB backend. Authenticated users get persistent tasks, live task activity notifications, and shared workspace chat over Socket.IO.

## Local setup

1. Start MongoDB and configure `services/pulseworks-backend/.env` from `.env.example`. Set a long random `JWT_SECRET` and set `FRONTEND_URL` to the exact origin printed by Vite (currently `http://127.0.0.1:5174`).
2. Install and start the backend from `services/pulseworks-backend` with `npm install` and `npm run dev`.
3. In the root `.env`, set `VITE_DEMO_MODE=false` and `VITE_TASKS_API_URL=http://localhost:5000/api/`.
4. Install and start the frontend from the repository root with `npm install` and `npm run dev`.

The first registered account is an admin; subsequent accounts are members. The HTTP-only auth cookie is shared by API requests and Socket.IO. Activity is scoped to the task owner except for admins; chat is shared by authenticated users. Production deployments must use HTTPS and set the backend `FRONTEND_URL` to the exact frontend origin.

Keep credentials in backend environment variables. Vite `VITE_*` values are public and must not contain secrets. Local demo mode remains enabled by default and does not connect to realtime services.

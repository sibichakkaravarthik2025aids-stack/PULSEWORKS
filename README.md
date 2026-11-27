# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Task API

The app uses local demo data by default. To use an external tasks API, set `VITE_DEMO_MODE=false` and configure `VITE_TASKS_API_URL` to an HTTPS base URL. Plain HTTP is accepted only for localhost during development. Vite exposes `VITE_*` values to the browser, so do not put API keys or other secrets in them.

The API must support `GET /tasks` returning an array of tasks and `POST /tasks` accepting a task object and returning the created task. Each task must contain a positive integer `id`, a `title`, `description`, `status` (`To do`, `In progress`, or `Done`), `priority` (`Low`, `Medium`, or `High`), and `dueDate` in `YYYY-MM-DD` format. Responses are validated; cookies are omitted, redirects are rejected, and requests time out after 10 seconds. Reset demo data is unavailable when using the external API.

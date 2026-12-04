# PulseWorks backend

## Authenticated realtime workspace

Set `MONGO_URI`, `FRONTEND_URL`, and `JWT_SECRET` in the backend environment, then run `npm install` and `npm run dev` from this directory. `FRONTEND_URL` must exactly match the browser origin. For local development, set `VITE_DEMO_MODE=false` and `VITE_TASKS_API_URL=http://localhost:5000/api/` in the frontend environment.

Login and registration set an HTTP-only JWT cookie. Activity (`GET /api/activity`) and chat history (`GET /api/chat/messages`) require that cookie. Socket.IO uses the same cookie and checks the configured browser origin; unauthenticated sockets are rejected. Activity is persisted and scoped to the task owner, with admins seeing all activity. Authenticated users share the persisted workspace chat. Messages are limited to 1000 characters and 20 per socket per minute. In production, serve both apps over HTTPS so cross-origin authentication cookies can use `SameSite=None; Secure`.

Task records may include `dueDate` as a calendar date, and statuses are `Pending`, `In progress`, or `Completed`.

## Task image attachments

Configure `MONGO_URI`, `FRONTEND_URL`, and the three Cloudinary settings from `.env.example` in the backend environment. Cloudinary credentials must remain server-side.

## AI task auto-summarizer

Configure `AI_API_KEY` on the backend to proxy summaries through `AI_API_URL` (an OpenAI-compatible chat completions endpoint). The API key must never be added to Vite variables. `AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `AI_RATE_LIMIT_WINDOW_MS`, and `AI_RATE_LIMIT_REQUESTS` are optional. If `AI_API_KEY` is absent, the server returns a local deterministic summary fallback for development.

Authenticated clients can call `POST /api/ai/summarize` with `{ "title": "...", "description": "..." }`, or `POST /api/tasks/:id/summarize` / `POST /api/ai/tasks/:id/summarize` to summarize a task owned by the current user. Both task routes enforce authentication and ownership. AI routes are rate-limited and return `429` when the configured limit is reached.

Send `POST /api/tasks/:id/attachments` as `multipart/form-data` with one file field named `image`. JPEG, PNG, GIF, and WebP files are accepted up to 5 MiB. The API checks the image signature, uploads it to Cloudinary over HTTPS, and appends the Cloudinary HTTPS URL to the task's `attachments` array in MongoDB.
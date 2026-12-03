# PulseWorks backend

## Task image attachments

Configure `MONGO_URI`, `FRONTEND_URL`, and the three Cloudinary settings from `.env.example` in the backend environment. Cloudinary credentials must remain server-side.

## AI task auto-summarizer

Configure `AI_API_KEY` on the backend to proxy summaries through `AI_API_URL` (an OpenAI-compatible chat completions endpoint). The API key must never be added to Vite variables. `AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `AI_RATE_LIMIT_WINDOW_MS`, and `AI_RATE_LIMIT_REQUESTS` are optional. If `AI_API_KEY` is absent, the server returns a local deterministic summary fallback for development.

Authenticated clients can call `POST /api/ai/summarize` with `{ "title": "...", "description": "..." }`, or `POST /api/tasks/:id/summarize` / `POST /api/ai/tasks/:id/summarize` to summarize a task owned by the current user. Both task routes enforce authentication and ownership. AI routes are rate-limited and return `429` when the configured limit is reached.

Send `POST /api/tasks/:id/attachments` as `multipart/form-data` with one file field named `image`. JPEG, PNG, GIF, and WebP files are accepted up to 5 MiB. The API checks the image signature, uploads it to Cloudinary over HTTPS, and appends the Cloudinary HTTPS URL to the task's `attachments` array in MongoDB.
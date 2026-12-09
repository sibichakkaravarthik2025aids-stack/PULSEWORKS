# Integration Plan

## Backend
- Project: `services/pulseworks-backend`
- Runtime: Node.js 24, Express, Mongoose, Socket.IO
- Start: `npm --prefix services/pulseworks-backend start`
- Test: `npm --prefix services/pulseworks-backend test -- --runInBand`
- Port: `5000`
- Health: none yet; add a GET health endpoint during integration
- Database: MongoDB
- Migration tool: none; integrate does not create seed data
- Connection env: `MONGO_URI`
- Auth env: `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`
- Frontend env: `FRONTEND_URL`

## Frontend
- Project: `services/web`
- Framework: React 19 + Vite
- Build: `npm --prefix services/web run build`
- Dev: `npm --prefix services/web run dev`
- API seam: `src/api/index.js` is the one-file swap point
- API types: `src/api/types.js`
- Mock client: `src/api/mockClient.js`
- Mock fixtures: `src/mocks/data.js`
- Preview state: `src/api/previewState.js`
- Repoint mock client to a live client in `src/api/index.js` only
- Delete mock seam files and mock-only state switcher during integration

## API Routes
- `POST /api/auth/register` - create account
- `POST /api/auth/login` - start authenticated session
- `POST /api/auth/logout` - end authenticated session
- `GET /api/auth/me` - current user
- `GET /api/tasks` - list tasks
- `POST /api/tasks` - create task
- `GET /api/tasks/:id` - read task
- `PUT /api/tasks/:id` - update task
- `DELETE /api/tasks/:id` - delete task
- `GET /api/activity` - list workspace activity
- `GET /api/chat` - list chat messages
- `POST /api/chat` - send chat message
- `POST /api/tasks/:id/summarize` - AI summary (enhancement)
- `POST /api/tasks/:id/attachments` - task attachment (enhancement)

## Database
- MongoDB collections: `users`, `tasks`, `activities`, `chatmessages`
- Environment: `MONGO_URI=mongodb://127.0.0.1:27017/pulseworks`
- Explicit requirement: no seed data
- Integrate may create indexes or migrations only if required, but must not seed fixtures

## Services
- Essential: MongoDB
- Enhancement: Cloudinary task attachment storage, Azure OpenAI-compatible AI summaries
- Enhancement failures must return fallback behavior and must not block core task/chat/auth flows

## Verification
- Frontend build passes: `npm --prefix services/web run build`
- Backend tests pass: `npm --prefix services/pulseworks-backend test -- --runInBand`
- Replace mock data with live API calls through `src/api/index.js`
- Smoke-test every route, auth cookie behavior, chat realtime event, task CRUD, activity, and frontend/backend end-to-end

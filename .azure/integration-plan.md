# Integration Plan

## Scope
- Frontend-only prototype. No backend, database, authentication, persistence, Azure resources, API routes, or live health reporting.

## Frontend
- Project: `services/web` (React 19 + Vite)
- Build: `npm --prefix services/web run build`
- Dev: `npm --prefix services/web run dev`
- API seam: `src/api/index.js` exports `api`
- API types: `src/api/types.js`
- Mock client: `src/api/mockClient.js`
- Mock fixtures: `src/mocks/data.js`
- Preview state switcher: `src/api/previewState.js`; fixed dev-only controls for data/loading/empty/error
- Demo state: React in-memory tasks and simulated status banner
- Task validation: strict Zod `src/taskSchema.js`
- Public configuration example: `services/web/.env.example`

## Integration Scope
- There is nothing to replace or migrate: frontend-only mock state remains intentionally local.
- Do not add backend credentials, a database, authentication, API routes, Azure resources, or persistence.
- Preserve the existing `api` seam and mock-state switcher unless implementation review requires a correction.
- Remove or leave generated assets only as ordinary frontend cleanup; no backend integration artifact is required.

## Verification
- `npm --prefix services/web run build` passes.
- `npm --prefix services/web run lint` passes.
- Confirm responsive dashboard, strict task validation, local task creation/reset, and simulated status-banner controls.

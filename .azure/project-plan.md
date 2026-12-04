# PulseWorks AI Dashboard — Design System Project Plan

**Status**: Realtime workspace implemented locally
**Created**: 2026-11-27
**Mode**: NEW

## 1. Project Overview

Build a responsive PulseWorks workspace with a React dashboard and an authenticated Express/MongoDB API. Signed-in users receive persisted task activity updates and can send messages in a live workspace chat over Socket.IO.

## 2. Requirements

- **Language and framework**: JavaScript with React + Vite, Express, MongoDB/Mongoose, and Socket.IO.
- **Dashboard shell**: Responsive top navigation and sidebar, adapting for narrow/mobile viewports.
- **Task overview**: Task cards with useful status, priority, and date information, populated from local demo state.
- **Authentication**: Register/login with an HTTP-only JWT cookie; Socket.IO handshakes validate the same token and configured frontend origin.
- **Task management**: Authenticated task access with ownership enforcement and server-side validation.
- **Live activity**: Persist task-created, updated, completed, and deleted events; stream them to task owners and admins; show unread notification counts.
- **Workspace chat**: Persist messages, stream to authenticated members, cap message length and per-connection send rate.
- **Demo mode**: Preserve local demo state; authenticated realtime features are available in external API mode.
- **Environment examples**: Keep frontend and backend example files free of real credentials. Never expose API secrets through Vite variables.

## 3. Services

| Service | Role | Technology | Responsibility |
|---|---|---|---|
| PulseWorks Workspace UI | Frontend | React + Vite, JavaScript, Fluent UI | Responsive task dashboard, authentication, activity notifications, and live chat |
| PulseWorks Backend | API/realtime | Express, MongoDB/Mongoose, Socket.IO | Cookie auth, task ownership, persisted activity and messages, and authenticated event delivery |

Demo state remains explicitly local; external mode uses the authenticated backend and MongoDB. Frontend validation complements, but does not replace, server-side validation and authorization.

## 4. Data Stores and Authentication

- **Data store**: MongoDB stores users, tasks, activity events, and chat messages.
- **Authentication**: JWT in an HTTP-only cookie; credentials are not exposed to browser JavaScript or Socket.IO payloads.
- **Authorization**: Members receive activity for their tasks; admins receive all task activity; signed-in users share chat.
- **External integrations**: Optional server-side AI summary provider and Cloudinary task attachments remain server-only.

## 5. Architecture and Behavior

- Keep the dashboard available in local demo mode and connect external mode to the authenticated API.
- Persist task activity and workspace chat in MongoDB, serve history over authenticated REST routes, and backfill history after socket reconnects.
- Validate task writes and chat payloads on the server; enforce ownership on task access and exact origin/JWT checks for sockets.
- Use credentialed CORS and HTTP-only cookies. Production cross-origin cookies require HTTPS and `SameSite=None; Secure`.
- Keep Vite environment variables public and non-secret; keep JWT and provider secrets in the backend environment.

## 6. Design System & UI

**Component Library**: Fluent UI v9
**Visual direction**: Calm, polished productivity dashboard with clear hierarchy, restrained color, legible typography, and consistent spacing.
**Layout**: Persistent desktop navigation/sidebar with a compact mobile navigation treatment; dashboard content reflows into a single column on small screens.
**Components**: App shell, navbar/sidebar, task summary/cards and form, activity notification count, live activity timeline, workspace chat, connection state, and demo states.
**Accessibility**: Semantic landmarks and headings, keyboard-accessible controls, visible focus, sufficient contrast, and programmatically associated labels/errors.


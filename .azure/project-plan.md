# Project Plan

**Status**: Awaiting Integration
**Created**: 2026-12-07
**Mode**: AUGMENT

---

## 1. Project Overview

**Goal**: Resume and complete the responsive PulseWorks AI workspace as a locally runnable React dashboard with authenticated task, activity, and chat capabilities. The project is designed so that every module is independently testable.

**App Type**: SPA + API

**API Login**: Yes

**Mode**: AUGMENT

**Deployment Plan**: No deployment plan found

---

## 2. PulseWorks Backend — API and realtime service

| Component | Technology |
|-----------|------------|
| **Language** | JavaScript |
| **Runtime** | Node |
| **Framework** | Express |
| **Package Manager** | npm |
| **Test Runner** | jest |
| **Mocking Library** | jest.mock |
| **Test Command** | npm test |
| **Orchestration** | docker-compose |

---

## 3. PulseWorks Workspace UI — Frontend

| Component | Technology |
|-----------|------------|
| **Language** | JavaScript |
| **Framework** | React + Vite |
| **Package Manager** | npm |
| **Test Runner** | jest |
| **Mocking Library** | jest.mock |
| **Test Command** | npm test |

---

## 4. Services Required

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|------------|---------------------|----------------------|----------------|
| MongoDB | Store users, tasks, activity events, and chat messages | MONGO_URI | mongodb://127.0.0.1:27017/pulseworks | Essential |
| Cloudinary | Optional task attachment storage | CLOUDINARY_URL | Not configured locally | Enhancement |
| Azure OpenAI | Optional server-side AI summaries | AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY | Not configured locally | Enhancement |

---

## 5. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Node.js | * | ✅ | v24.14.1 |
| npm | * | ✅ | 11.11.0 |

### Debug

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Docker | PulseWorks Backend | ❓ | Unconfirmed |
| Docker Compose | PulseWorks Backend | ❓ | Unconfirmed |
| Chrome or Edge | PulseWorks Workspace UI | ✅ | Chrome detected |
| `ms-azuretools.vscode-azurefunctions` | PulseWorks Backend | ❓ | Extension folder unconfirmed |

---

## 6. Design System & UI

**Component Library**: Fluent UI v9
**Style Direction**: Calm, polished productivity dashboard with clear hierarchy, restrained color, legible typography, and consistent spacing.
**Typography**: Segoe UI Variable, system-ui

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#0F6CBD` | Primary task actions, active navigation, and workspace links |
| `accent`  | `#2D7D46` | Completion highlights, positive activity, and successful states |
| `surface` | `#F5F7FA` | App canvas, panels, and modal surfaces |
| `text`    | `#17212B` | Headings, task names, chat messages, and body copy |
| `muted`   | `#667085` | Secondary dates, timestamps, descriptions, and metadata |
| `border`  | `#D0D5DD` | Dividers, card borders, input outlines, and side navigation rules |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Workspace Dashboard | `/` | Summarize task progress and recent workspace activity | `header, sidebar, main, kpi-row, grid, action-bar` |
| Tasks | `/tasks` | Review, filter, create, update, and complete tasks | `header, sidebar, main, tabs, card-list, form, modal` |
| Workspace Chat | `/chat` | Read and send persistent workspace messages | `header, sidebar, main, split(sidebar|list), form` |

### Sample Content

Workspace Dashboard — Task summary:
| Task | Owner | Priority | Status |
| Product launch checklist | Maya Chen | High | In Progress |
| Review Q4 roadmap | Liam Patel | Medium | Ready |
| Publish accessibility audit | Noor Rahman | High | Completed |

Tasks — Task record:
| Title | Assignee | Due Date | Status |
| Finalize onboarding copy | Maya Chen | 2026-12-11 | In Progress |
| Archive old sprint board | Liam Patel | 2026-12-09 | Completed |
| QA workspace notifications | Noor Rahman | 2026-12-14 | Ready |

Workspace Chat — Message:
| Sender | Message | Time |
| Maya Chen | The launch checklist is ready for final review. | 10:24 AM |
| Liam Patel | I moved the roadmap notes into the shared task. | 10:31 AM |
| Noor Rahman | The accessibility audit is complete. | 10:38 AM |

---

## 7. Project Structure

```
PULSEWORK/
├── .azure/
│   └── project-plan.md
├── src/
│   ├── App.jsx
│   ├── LiveWorkspace.jsx
│   ├── api/
│   ├── assets/
│   └── mocks/
├── services/
│   └── pulseworks-backend/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       └── __tests__/
├── package.json
└── vite.config.js
```

---

## 8. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | POST | `/api/auth/register` | Create a user account | `{ name, email, password }` | `{ user }` | 201, 422, 409 |
| 2 | POST | `/api/auth/login` | Start an authenticated session | `{ email, password }` | `{ user }` | 200, 401, 422 |
| 3 | POST | `/api/auth/logout` | End the authenticated session | — | `{ message }` | 200 |
| 4 | GET | `/api/tasks` | List tasks available to the signed-in user | — | `{ tasks }` | 200, 401 |
| 5 | POST | `/api/tasks` | Create a task | `{ title, description, priority, status, dueDate }` | `{ task }` | 201, 401, 422 |
| 6 | GET | `/api/activity` | Read persisted workspace activity | — | `{ activity }` | 200, 401 |
| 7 | GET | `/api/chat` | Read persisted chat history | — | `{ messages }` | 200, 401 |
| 8 | POST | `/api/chat` | Send a workspace message | `{ content }` | `{ message }` | 201, 401, 422 |

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, smoke-test the backend, and create the migrations
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready; it uses **azure-app-onboard** for architecture, cost estimation, IaC generation, provisioning, and health verification


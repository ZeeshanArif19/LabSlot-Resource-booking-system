# LabSlot — Campus Resource Booking System

LabSlot is a full-stack web application for managing and reserving campus lab rooms, workstations, and shared equipment. Students can browse active resources, view live hourly slot availability, and submit booking requests, while administrators review requests, leave remarks, and manage the resource catalog.

## Features

### Student Features
- **Account Registration & Authentication**: Self-registration creates `STUDENT` accounts (elevated roles in request payloads are ignored). Sessions use signed JWT Bearer tokens.
- **Resource Catalog**: Browse active campus resources with live search (name, description, location, category) and category filter pills.
- **Live Slot Availability**: Pick any date to view all 8 fixed one-hour slots (`09:00`–`17:00`) with real-time status badges (`AVAILABLE`, `PENDING`, `APPROVED`, `PAST`, and personal `MY PENDING` / `MY APPROVED` indicators).
- **Booking Requests & Tracking**: Submit a booking request with a purpose note, filter personal bookings by status (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`), view admin remarks, and cancel active bookings to immediately release the slot.

### Admin Features
- **Bookings Queue**: View all student booking requests with status and date filters.
- **Approval Workflow**: Approve `PENDING` bookings or reject `PENDING`/`APPROVED` bookings with optional remarks. Rejections atomically release the slot so other students can book it.
- **Resource Management**: Create, edit, and soft-delete (deactivate/reactivate) resources. Deactivated resources are hidden from students while preserving historical booking records.

### Conflict Prevention & Reliability
- **Atomic Double-Booking Prevention**: Active bookings (`PENDING` or `APPROVED`) store an `activeSlotKey` (`<resourceId>:<bookingDate>:<timeSlot>`) backed by a MongoDB **partial unique index** (`{ activeSlotKey: { $type: 'string' } }`), preventing race-condition double bookings at the database layer.
- **Clean Slot Release**: Cancelling or rejecting a booking atomically `$unset`s `activeSlotKey`, allowing multiple cancelled/rejected records for the same slot without duplicate-key collisions.
- **Per-Student Overlap Check**: Prevents a single student from holding two active bookings for the same date and time slot across different resources.
- **Date & Slot Validation**: Rejects past dates, malformed calendar dates, invalid slot strings, and time slots that have already started today.

---

## Technologies Used & Architecture

### Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router 6, Tailwind CSS 3, Lucide React |
| **Backend** | Node.js, Express 4, Mongoose 8, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS, `dotenv` |
| **Database** | MongoDB (local or Atlas) |
| **Testing** | Vitest, Supertest, `mongodb-memory-server` |

### Application Architecture

```mermaid
flowchart LR
    Client["React + Vite SPA\n(localhost:5173)"] -->|"Proxy /api"| API["Express REST API\n(localhost:4000)"]
    API --> Auth["JWT Auth & RBAC Middleware"]
    Auth --> Controllers["Controllers\n(Auth, Resource, Booking)"]
    Controllers --> Models["Mongoose Models\n(User, Resource, Booking)"]
    Models --> DB[("MongoDB")]
```

### Project Structure

```text
LabSlot-Resource-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment validation & MongoDB connection
│   │   ├── controllers/     # auth, resource, booking request handlers
│   │   ├── middleware/      # JWT authentication, optional auth, RBAC, error handler
│   │   ├── models/          # User, Resource, Booking schemas & indexes
│   │   ├── routes/          # /api/auth, /api/resources, /api/bookings
│   │   ├── scripts/         # seedAdmin.js (idempotent admin bootstrap)
│   │   ├── utils/           # AppError, asyncHandler, jwt, slots, validators
│   │   ├── app.js           # Express app configuration
│   │   └── server.js        # Entry point (env check, DB connect, listen)
│   ├── tests/               # Integration tests (auth, resources, bookings)
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
└── frontend/
    ├── src/
    │   ├── api/             # Fetch API client with Bearer token injection
    │   ├── components/      # Layout, ProtectedRoute, StatusBadge
    │   ├── context/         # AuthContext (session & role state)
    │   ├── pages/           # Login, Register, Resources, Detail, MyBookings, Admin pages
    │   ├── utils/           # Date & slot formatting helpers
    │   ├── App.jsx          # Route definitions
    │   ├── index.css        # Tailwind directives & shared utility classes
    │   └── main.jsx
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    └── vite.config.js       # Dev server & /api proxy to backend
```

### Core API Endpoints

| Group | Method | Endpoint | Access | Description |
| --- | --- | --- | --- | --- |
| **Auth** | `POST` | `/api/auth/register` | Public | Register a new `STUDENT` account |
| **Auth** | `POST` | `/api/auth/login` | Public | Authenticate and receive JWT + user |
| **Auth** | `GET` | `/api/auth/me` | Authenticated | Get the current user profile |
| **Resources** | `GET` | `/api/resources` | Public / Optional Auth | List resources (search, category, pagination; admin `includeInactive`) |
| **Resources** | `GET` | `/api/resources/:id` | Public / Optional Auth | Get single resource details |
| **Resources** | `GET` | `/api/resources/:id/availability` | Public / Optional Auth | Get fixed hourly slot availability for `?date=YYYY-MM-DD` |
| **Resources** | `POST` | `/api/resources` | `ADMIN` | Create a new resource |
| **Resources** | `PATCH` | `/api/resources/:id` | `ADMIN` | Update resource fields or `isActive` status |
| **Resources** | `DELETE` | `/api/resources/:id` | `ADMIN` | Soft-delete (deactivate) a resource |
| **Bookings** | `POST` | `/api/bookings` | `STUDENT` | Create a `PENDING` booking request |
| **Bookings** | `GET` | `/api/bookings/me` | Authenticated | List current user's bookings (optional `?status=`) |
| **Bookings** | `GET` | `/api/bookings` | `ADMIN` | List all bookings (filters: `status`, `resourceId`, `date`) |
| **Bookings** | `GET` | `/api/bookings/:id` | Owner / `ADMIN` | View a single booking |
| **Bookings** | `PATCH` | `/api/bookings/:id/cancel` | Owner `STUDENT` | Cancel a booking and release the slot |
| **Bookings** | `PATCH` | `/api/bookings/:id/approve` | `ADMIN` | Approve a `PENDING` booking with optional remarks |
| **Bookings** | `PATCH` | `/api/bookings/:id/reject` | `ADMIN` | Reject an active booking and release the slot |

---

## Installation and Execution Instructions

### Prerequisites
- **Node.js** 18+ and **npm**
- **MongoDB** running locally (default `mongodb://127.0.0.1:27017/labslot`) or a MongoDB Atlas URI

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your configuration:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/labslot
JWT_SECRET=replace-this-with-a-long-random-secret
JWT_EXPIRES_IN=7d

ADMIN_NAME=Lab Admin
ADMIN_EMAIL=admin@labslot.local
ADMIN_PASSWORD=Admin@123
```

Seed the initial admin account (safe to re-run):

```bash
npm run seed:admin
```

Start the backend API server:

```bash
npm run dev
```

The API will be available at `http://localhost:4000` (health check: `GET /health`).

### 2. Frontend Setup

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies all `/api/*` requests to `http://localhost:4000`.

### 3. Production Build (Frontend)

```bash
cd frontend
npm run build
npm run preview
```

---

## Screenshots & Demonstration

### Resource Catalog
![Resource Catalog](docs/screenshots/resources-catalog.png)

### Student Registration
![Student Registration](docs/screenshots/register.png)

### Slot Availability (Public View)
![Slot Availability](docs/screenshots/slot-availability.png)

### Booking Request Submitted (`MY PENDING`)
![Booking Request Submitted](docs/screenshots/slot-booking-submitted.png)

### Slot Availability — Other Student View (`BOOKED`)
![Slot Booked Other User](docs/screenshots/slot-booked-other-user.png)

### Student — My Bookings (Pending)
![My Bookings Pending](docs/screenshots/my-bookings-pending.png)

### Student — My Bookings (Approved with Admin Remarks)
![My Bookings Approved](docs/screenshots/my-bookings-approved.png)

### Admin — Bookings Queue
![Admin Bookings Queue](docs/screenshots/admin-bookings.png)

### Admin — Approve Booking Modal
![Admin Approve Booking Modal](docs/screenshots/admin-approve-modal.png)

### Admin — Manage Resources
![Admin Manage Resources](docs/screenshots/admin-resources.png)

### Admin — Add Resource Modal
![Admin Add Resource Modal](docs/screenshots/admin-add-resource.png)

---

## Testing and Known Limitations

### Running the Backend Tests

```bash
cd backend
npm test
```

The Vitest + Supertest integration suite uses `mongodb-memory-server` (or an installed local `mongod` binary if available offline) and covers **3 test files / 13 tests**:
- **Auth (`tests/auth.test.js`)**: Student registration, ignoring elevated roles, duplicate email (`409`), login success/failure, and `/api/auth/me` token validation.
- **Resources (`tests/resources.test.js`)**: Admin create/update/soft-delete, student mutation rejection (`403`), search & category filtering, and hourly slot availability.
- **Bookings (`tests/bookings.test.js`)**: Double-booking prevention, concurrent race-condition booking via unique index (`[201, 409]`), per-student overlap rejection, past date & invalid slot rejection, multiple cancellations/rejections without index collision, owner-only cancellation, and admin approve/reject workflows.

### Known Limitations
- **Fixed Hourly Slots & Local Timezone**: Slots are hardcoded to one-hour blocks between `09:00` and `17:00` and compared against the server's local clock/date (`toDateString` / `getHours`). Multi-campus or timezone-aware deployments would need per-resource schedules and explicit timezone handling.
- **No Email / Push Notifications**: Students are not automatically notified by email when an admin approves, rejects, or adds remarks to a booking; status updates are viewed in the app.
- **No Automated Frontend Tests**: Only the backend has automated integration tests; the frontend is currently verified with `vite build` and manual checks.
- **Token Storage in `localStorage`**: JWTs are stored in `localStorage` rather than `HttpOnly` cookies, and there is no refresh-token rotation or server-side token revocation list.
- **Image URLs Only**: Resources accept external `http`/`https` image URLs; direct file uploads are not implemented.
- **Pagination UI**: Backend endpoints support `page` and `limit`, but the current frontend loads a single page of results without page controls.
- **Manual Search on Admin Queue**: The admin bookings queue filters by status and date, but does not yet provide a text search bar or resource dropdown filter in the UI.

---

## Code0 Usage Experience

Code0 was used as an AI-assisted development tool throughout the development of LabSlot. It helped with project planning, implementation, code organization and testing. I reviewed the generated implementation and used tests, build checks and manual workflow testing to verify the application.

### 1. Project Architecture and Development Planning

**Activity:** Requirement analysis and architecture design.

- **How Code0 helped:** Used Code0 to analyse the project requirements and propose the application architecture, including the folder structure, MongoDB schemas, REST API endpoints, authentication strategy, booking conflict prevention and frontend component structure.
- **Independent verification:** Reviewed the proposed architecture against the assignment requirements and refined the scope to avoid unnecessary complexity. Particular attention was given to role-based access, resource management and booking rules.
- **Outcome:** Established a clear implementation plan with separate backend and frontend modules, three primary MongoDB models and a well-defined booking workflow.

### 2. Backend Development and Authentication

**Activity:** Implementing the backend foundation, authentication and resource management.

- **How Code0 helped:** Assisted in scaffolding the Express backend, creating Mongoose models and indexes, implementing authentication endpoints, authorization middleware, the admin seed script and resource management APIs.
- **Independent verification:** Reviewed the authentication and authorization implementation, checked that public registration could not create administrator accounts, and used the backend test suite to verify API behaviour.
- **Outcome:** Implemented a structured REST API with JWT authentication, password hashing, role-based access control and resource management functionality.

### 3. Booking Logic and Conflict Prevention

**Activity:** Implementing the core booking workflow and handling booking conflicts.

- **How Code0 helped:** Assisted in implementing booking creation, availability checking, booking status transitions, administrative approval/rejection and cancellation logic. It also helped implement database-level protection against conflicting reservations.
- **Independent verification:** Reviewed the booking rules and database indexes, and checked the implementation through backend tests covering booking operations and conflict scenarios.
- **Outcome:** Implemented the core reservation workflow, including protection against double bookings and controlled transitions between booking statuses.

### 4. Frontend Integration, Testing and Code Review

**Activity:** Building the frontend and verifying the complete application.

- **How Code0 helped:** Assisted in scaffolding the React application, setting up routing, Tailwind CSS, the API client and authentication context. It also helped develop the student and administrator interfaces.
- **Independent verification:** Ran the backend test suite and frontend production build, reviewed the application behaviour and performed manual workflow checks across the student and administrator interfaces.
- **Outcome:** Completed the frontend-backend integration and verified the major application workflows before preparing the project for submission.

### Overall Experience

Code0 was useful for accelerating initial implementation and maintaining a structured development workflow. However, generated code still required review and verification, particularly around authentication, authorization and booking conflict handling.

The experience reinforced the importance of treating AI-generated code as a development aid rather than assuming that generated implementations are automatically correct.

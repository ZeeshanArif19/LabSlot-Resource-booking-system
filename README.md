# LabSlot — Campus Resource Booking System

LabSlot is a full-stack campus lab and equipment booking platform with role-based access (`STUDENT` and `ADMIN`), fixed hourly time slots (09:00–17:00), and atomic conflict prevention via MongoDB partial unique indexes.

## Project Structure

- `backend/` — Express + Mongoose REST API with Vitest/Supertest integration tests
  - `src/models/` — `User`, `Resource`, `Booking`
  - `src/controllers/` — Auth, Resource, Booking logic
  - `src/routes/` — `/api/auth`, `/api/resources`, `/api/bookings`
  - `src/middleware/` — JWT auth (`authenticate`, `optionalAuthenticate`, `requireRole`) & central error handler
  - `src/scripts/seedAdmin.js` — Admin seed script
  - `tests/` — Integration tests using `mongodb-memory-server`
- `frontend/` — React + Vite + Tailwind CSS SPA
  - `src/api/client.js` — Fetch API client with Bearer token auth
  - `src/context/AuthContext.jsx` — Session & role management
  - `src/pages/` — Resources catalog, slot availability & booking, student bookings, admin queue, admin resource manager

## Getting Started

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB URI, JWT_SECRET, and admin credentials
npm install
npm run seed:admin
npm run dev
```

Run backend tests:

```bash
cd backend
npm test
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:4000`.

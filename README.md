# Sahulat — Pakistan's Everyday Services Super-App

Sahulat is a full-stack MERN (MongoDB, Express.js, React, Node.js) web application for booking verified home services, home healthcare visits, and everyday repairs across Pakistan (Lahore, Karachi, Islamabad, and Rawalpindi).

## Architecture & Directory Structure

- **`frontend/`**: React (Vite), Tailwind CSS v4, React Router, Context API, Axios, React Hook Form, GSAP, and Socket.IO Client
  - `components/`: Reusable UI components (`common/`, `layout/`, `booking/`)
  - `context/`: In-memory JWT `AuthContext` and real-time `NotificationContext`
  - `hooks/`: `useGsapReveal` animation hook
  - `pages/`: Public pages (`HomePage`, `ServicesPage`, `AboutPage`, `TrackPage`), Auth (`LoginPage`, `SignupPage`), and Role Portals (`CustomerDashboard`, `ProviderDashboard`, `AdminDashboard`)
  - `routes/`: `AppRoutes` with RBAC `ProtectedRoute`
  - `services/`: Typed Axios API layer (`api.ts`) and Socket.IO client (`socket.ts`)
  - `utils/`: PKR formatters, Pakistani city/area catalogs, and idempotency key helpers
- **`backend/`**: Node.js, Express.js, Mongoose, JWT, bcryptjs, Socket.IO, Multer, and Cloudinary
  - `config/`: MongoDB connection (`db.js` supporting `MONGODB_URI` with embedded MongoDB fallback), Cloudinary/local upload handler (`cloudinary.js`), and initial catalog seeder (`seed.js`)
  - `model/`: `User`, `ProviderProfile`, `Service`, `Booking` (with immutable append-only `statusHistory`), `WalletTransaction` (with unique `idempotencyKey`), `Notification`, and `Counter`
  - `controller/`: Auth, Services, Providers, Bookings, Wallet, Notifications, and Admin Analytics handlers
  - `middleware/`: JWT authentication (`protect`), RBAC (`authorize`), Multer file filtering (`uploadDocumentsMiddleware`), and centralized error handling
  - `utils/`: Atomic `SH-YYYY-NNNN` & `RCP-YYYY-NNNN` generators, idempotency lookup, JWT helpers, and Socket.IO notification broadcaster
  - `index.js`: Express app, JWT-authenticated Socket.IO server, and API router

## Core Features

1. **Role-Based Auth & First-Run Admin Claim**:
   - Supports `Customer`, `Provider`, and `Admin` roles with `bcryptjs` password hashing and JWT authentication.
   - Admin signup enforces a server-verified invite passcode (`SAHULAT_ADMIN_PASSCODE` or first-run interactive Admin claim stored hashed in MongoDB).
2. **Provider Verification & Document Upload**:
   - Providers submit business details and upload CNIC/license images or PDFs via Multer and Cloudinary (with local confined storage fallback when Cloudinary keys are unset).
   - Admins review uploaded documents in a split-view panel to Approve/Verify or Reject applications. Verified providers display a `Verified` badge.
3. **Booking Lifecycle & Immutable Status History**:
   - Every booking receives an atomic tracking ID (`SH-2026-0001`).
   - Enforces valid transitions across `Requested → Accepted → On the way → In Progress → Completed` (or `Cancelled`).
   - Mongoose pre-save and update hooks enforce append-only immutability on `statusHistory`.
4. **Real-Time Socket.IO & Persistent Notifications**:
   - Socket.IO connections authenticate via JWT handshake and join user/role rooms for instant booking alerts and status updates, synced with the top notification bell.
5. **Idempotent Sahulat Wallet & Receipts**:
   - Customers pay for bookings in PKR using simulated Sahulat Wallet funds.
   - Enforces unique `(user, idempotencyKey)` database constraints and atomic conditional balance deduction (`$gte: amount`) so retries or duplicate clicks never double-charge.

## API Endpoints

- `GET /api/auth/admin-setup-status` · `POST /api/auth/bootstrap-admin` · `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET /api/services` · `GET /api/services/:id` · `POST /api/services`
- `GET /api/providers` · `GET /api/providers/me` · `POST /api/providers/apply` · `PATCH /api/providers/:id/verify`
- `GET /api/bookings/track/:trackingNumber` · `GET /api/bookings` · `POST /api/bookings` · `PATCH /api/bookings/:id/status`
- `GET /api/wallet` · `POST /api/wallet/topup` · `POST /api/wallet/pay/:bookingId` · `GET /api/wallet/receipt/:bookingId`
- `GET /api/notifications` · `PATCH /api/notifications/:id/read` · `PATCH /api/notifications/read-all`
- `GET /api/admin/stats`

## Local Setup

1. Copy `.env.example` to `.env` and optionally set `MONGODB_URI`, `SAHULAT_ADMIN_PASSCODE`, and Cloudinary credentials.
2. Install dependencies: `npm install`
3. Start development server (Express + Socket.IO + Vite on port 3000): `npm run dev`
4. Build for production: `npm run build`

# SubSense — Subscription Intelligence & Management

SubSense is a premium, full-stack subscription management system designed for businesses to track, score, and optimize software subscriptions. It provides a visual dashboard to monitor monthly spends, assess app health scores, set renewal notifications, manage team permissions, and export reports.

---

## Technical Stack
*   **Frontend**: React (Create React App), Tailwind CSS, Lucide icons (Tabler Icons).
*   **Backend**: Node.js, Express, JSON Web Tokens (JWT) authentication.
*   **Database**: MongoDB, Mongoose ODM.

---

## Features
1.  **Dashboard Analytics**: Visual cards for total monthly spend, active subscriptions count, average health scores, and upcoming renewals.
2.  **Spend Category Breakdowns**: Real-time spending percentages per software category (Design, CRM, Productivity, etc.).
3.  **Active Subscriptions Overview**: Interactive grid or table layout. Features include sorting, search filters, and detail edits.
4.  **Admin Panel**: 
    *   **Overview**: Detailed category budget usage and recent activity stream.
    *   **Users**: Invitation, delete, and permission updates (Admin, Manager, Viewer).
    *   **Audit Logs**: Comprehensive event trail detailing creations, edits, and deletions.
    *   **Settings**: Global preference options (currency selection, data retention duration, notification toggles).
    *   **CSV Data Export**: Instant database dump format for spreadsheets.

---

## Installation & Running Locally

### 1. Prerequisites
Ensure you have **Node.js** (v16+) and **MongoDB** installed and running on your machine.

---

### 2. Environment Variables (.env)
The project is configured with pre-set environment files for local evaluation:

#### Backend Config (`backend/.env`)
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/subsense
JWT_SECRET=supersecret12345
NODE_ENV=development
```

#### Frontend Config (`frontend/.env`)
```env
REACT_APP_API_URL=http://localhost:5000/api
```

---

### 3. Setup and Run Commands

To start the application, open two separate terminal windows (one for the backend and one for the frontend):

#### Terminal 1: Backend Setup
```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Seed the database with mock records (users, subscriptions, logs)
npm run seed

# Start the Express server
npm run dev
```
*The server will run on `http://localhost:5000`.*

#### Terminal 2: Frontend Setup
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start the React app
npm start
```
*The frontend will run on `http://localhost:3000` and open automatically.*

---

## Evaluation Credentials
To evaluate the admin features of the platform, sign in using the seeded credentials:

*   **Email Address**: `gowtham@company.com`
*   **Password**: `password123`
*   **Role**: Administrator

*Note: You can also register a new account on the register screen, which will automatically assign the Admin role during development testing.*

---

## Directory Structure

```text
subsense/
├── backend/
│   ├── config/          # Database connection configuration
│   ├── middleware/      # Authentication & admin role authorization middleware
│   ├── models/          # Mongoose Schemas (User, Subscription, Settings, AuditLog)
│   ├── routes/          # Express Routers (auth, subscriptions, admin actions)
│   ├── tests/           # Integration tests using Jest & Supertest
│   ├── .env             # Backend environment settings
│   ├── server.js        # Express application entry point
│   └── seed.js          # Database seeding script (mock data generator)
└── frontend/
    ├── public/          # Public HTML and static assets
    └── src/
        ├── components/  # Page layouts, sidebar, protected route wrapping
        ├── context/     # Auth Context state provider
        ├── pages/       # Login, Register, Dashboard, Subscriptions, Admin views
        └── services/    # api.js API client (HTTP fetch request layer)
```

---

## API Endpoints Reference

### Authentication (`/api/auth`)
*   `POST /register` — Register a new user account (defaults to `Admin` role in development).
*   `POST /login` — Log in to an existing account and obtain JWT.
*   `GET /me` — Retrieve the logged-in user's profile details.

### Subscriptions (`/api/subscriptions`)
*   `GET /` — Fetch all subscriptions associated with the platform.
*   `GET /stats` — Compile aggregate analytics (monthly totals, averages, risks, renewal warnings).
*   `GET /:id` — Get details of a single subscription.
*   `POST /` — Add a new subscription.
*   `PUT /:id` — Update subscription details (cost, seats, renewals, score).
*   `DELETE /:id` — Delete a subscription.

### Admin Panel (`/api/admin`)
*   `GET /stats` — Retrieve global system counts, category budgets, and activities.
*   `GET /users` — List all registered platform users.
*   `POST /users/invite` — Invite a new member to join the platform.
*   `PUT /users/:id` — Update user role or status.
*   `DELETE /users/:id` — Permanently remove a user record.
*   `GET /logs` — Retrieve full historical audit activities.
*   `GET /settings` — View global settings configurations.
*   `PUT /settings` — Update global configurations (currencies, alert toggles).
*   `GET /export` — Download a CSV backup containing all subscription items.


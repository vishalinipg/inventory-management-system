<div align="center">

# Inventory Management System (IMS)

**A full-stack Inventory Management System featuring role-based access control, transactional purchase and sales workflows, concurrency-controlled inventory updates, and on-demand dashboard analytics.**

![React](https://img.shields.io/badge/React-18.2.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-4.18.2-000000?style=for-the-badge&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0.16+-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.4.2-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-1.6.8-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![Helmet](https://img.shields.io/badge/Helmet-Security-000000?style=for-the-badge&logo=helmet&logoColor=white)

</div>

---

## Key Features

- **Role-Based Access Control (RBAC)**: JWT-authenticated sessions with `Admin` and `Staff` permissions enforced on both React routes and Express route handlers.
- **Transactional Purchases & Sales**: Multi-item order creation, editing (with delta stock reconciliation), and deletion wrapped in SQL transactions with `rollback()` on failure.
- **Concurrency-Controlled Stock Handling**: Row-level `SELECT ... FOR UPDATE` locking, ascending `Product_ID` lock ordering, SQL transactions, and `CHECK (Quantity_In_Stock >= 0)` work together to prevent overselling under concurrent requests, with a `BEFORE INSERT` MySQL trigger as a secondary guard.
- **Dashboard Analytics**: On-demand Chart.js visualizations for 6-month sales vs. purchase trends, top-selling products, revenue summary, and low-stock alerts.
- **Database Integrity**: 9-table relational MySQL schema compatible with strict `ONLY_FULL_GROUP_BY`, using foreign keys, `CHECK` constraints, `UNIQUE` constraints, and 10-digit contact triggers.
- **Responsive UI & Clean Icons**: Dark theme with collapsible slide-over sidebar, responsive multi-item order rows, keyboard focus outlines, and a zero-dependency stroke SVG icon set.
- **Security Hardening**: `helmet` security headers, API and login rate limiting, configurable CORS (`CLIENT_URL`), `1mb` body limit, `NODE_ENV`-gated error responses, production HTTPS redirect, and `bcryptjs` password hashing.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, React Router v6 | Single-page application & client-side route guards |
| **Data Visualization** | Chart.js 4, `react-chartjs-2` | Sales/purchase trends & top-products charts |
| **Notifications & UI** | `react-hot-toast`, Custom SVG Icons | Toast feedback & zero-dependency icon set |
| **HTTP Client** | Axios | API calls with JWT request & auth-expiry interceptors |
| **Backend** | Node.js, Express 4 | RESTful API server & middleware pipeline |
| **Authentication** | `jsonwebtoken`, `bcryptjs` | Stateless JWT auth & salted password hashing |
| **Security** | `helmet`, `express-rate-limit`, `cors` | Security headers, rate limiting, & origin control |
| **Database** | MySQL 8.0.16+ (`mysql2`) | Pooled connections, transactions, row locks, & triggers |

---

## Architecture Diagram

```mermaid
flowchart LR
    subgraph Client ["React Frontend (:3000)"]
        UI["Pages · Components · AuthContext"]
        Axios["Axios · HTTP · JWT Interceptor"]
        UI --> Axios
    end

    subgraph Server ["Express Backend (:5000)"]
        Edge["Helmet · HTTPS redirect (prod) · CORS · Rate Limit · Body Limit"]
        Public["Public Routes\n(/api/health, /api/auth/login)"]
        Auth["Auth Middleware\n(JWT Verification + Admin Guard where required)"]
        Controllers["Controllers & Validation\n(Transactions · FOR UPDATE · SQL)"]
        Edge --> Public
        Edge --> Auth --> Controllers
    end

    subgraph DB ["MySQL Database (ims)"]
        Pool["mysql2 Connection Pool · 9 Tables · Constraints · Triggers"]
    end

    Axios -- "HTTP / JSON" --> Edge
    Controllers -- "Parameterized SQL" --> Pool
```

---

## Engineering & Reliability

- **Atomic Multi-Item Transactions**: `purchaseController.js` and `salesController.js` execute header inserts/updates, detail updates, and stock adjustments inside `conn.beginTransaction()` / `commit()` / `rollback()`, releasing pooled connections in `finally`.
- **Consistent Lock Ordering**: Purchase and sales mutations lock the order header (`Purchase` / `Sales` `FOR UPDATE`) first where editing/deleting, then lock affected `Product` rows in ascending `Product_ID` order to prevent deadlocks.
- **Database-Level Stock Validation**: A `BEFORE INSERT` trigger (`check_stock_before_sale`) on `Sales_Details` and `CHECK (Quantity_In_Stock >= 0)` on `Product` act as secondary safety guards.
- **Net-Delta Stock Reconciliation on Edits**: Updating an existing purchase (`newQty - oldQty`) or sale (`oldQty - newQty`) applies a single net delta per `Product_ID` instead of reversing and reapplying full quantities—preventing spurious `CHECK` constraint failures on partially sold purchases.
- **Lock Conflict Handling**: `backend/utils/transaction.js` exports `isLockError` (used by `purchaseController.js` and `salesController.js` `update` handlers to return `409 Conflict` on `ER_LOCK_DEADLOCK` / `ER_LOCK_WAIT_TIMEOUT`) and a standalone `runWithRetry` helper (available for full-transaction retry with rollback and connection release, not yet wired into controllers).
- **Shared Input Validation**: `backend/utils/validation.js` provides `isValidNonNegativePrice`, `isValidCalendarDate` (rejects impossible dates like `2026-02-31` and non-leap `2026-02-29`), and `hasDuplicateProductIds` (normalizes `1` vs `'1'`).
- **Strict SQL Mode Compatibility**: All 5 `GROUP BY` queries across `dashboard`, `purchases`, and `sales` pass with `ONLY_FULL_GROUP_BY` enabled—no session `sql_mode` override is used in `backend/config/db.js`.

---

## Verification & Test Results

### 1. Backend Integration Tests *(Committed — `cd backend && npm test`)*

| Test | Result | Notes |
| :--- | :---: | :--- |
| Jest + Supertest suite (`backend/tests/inventory.test.js`) | **Passed** | `13/13` tests passing in `7.4 s` against MySQL with automatic cleanup in `afterAll` |
| Auth & RBAC | **Passed** | Invalid login (`401`), normalized `/api/auth/me`, invalid JWT (`403`), Staff denied on Admin endpoints (`403`) |
| Validation & edge cases | **Passed** | Non-string `Category_Name` (`400`), invalid prices, `2026-02-31` / `2026-02-29`, duplicate `1` vs `'1'` |
| Transactions, rollback & net-delta edits | **Passed** | Zero-price leap-day purchase, multi-item rollback, partially sold purchase edits (`10 → 8 → 8 → 12 → 5 rejected`) & delete rejection |
| Concurrent sales & strict `ONLY_FULL_GROUP_BY` | **Passed** | 2 simultaneous sales of `7` against `10` in stock (`[201, 400]`, final stock `3`); dashboard succeeds under strict mode |

### 2. Frontend Component Tests *(Committed)*

| Test | Result | Notes |
| :--- | :---: | :--- |
| Login component suite (`frontend/src/App.test.js`) | **Passed** | `5/5` React Testing Library tests passing via `npm test` |
| Production frontend build | **Passed** | `npm run build` exited with code `0` and zero warnings |

### 3. Browser E2E Verification *(Committed — `node frontend/e2e/full_e2e.js`)*

| Test | Result | Notes |
| :--- | :---: | :--- |
| Auth, RBAC & refresh persistence | **Passed** | Invalid login stays on `/login`, Admin login & refresh preserve `ADMIN` badge, logout clears token, Staff hides `Categories`/`Users` and redirects `/dashboard/categories` → `/dashboard` |
| Category CRUD (Create, Edit, Delete) | **Passed** | `created: true`, `edited: true`, `deleted: true` in headless Chrome |
| Product → Purchase (`+5`) → Sale (`-3`) stock flow | **Passed** | Created with stock `10`, purchase & sale modals submitted cleanly with `0` errors, final stock rendered as **`12`** in Products UI, `0` runtime exceptions, full cleanup |

---

## Security Highlights

- **Parameterized SQL**: Every controller query uses `?` placeholders; no SQL template interpolation was found in the controllers.
- **Error Exposure Control**: The global error handler and all 25 controller error handlers only include `error: err.message` when `NODE_ENV=development`.
- **Rate Limiting**: `express-rate-limit` enforces `300` requests / 15 min on `/api` and `15` login attempts / 15 min on `/api/auth/login`. *Note: the default in-memory store is per-process; use a shared store (e.g., Redis) for multi-instance deployments.*
- **Security Headers & HTTPS**: `helmet()` sets HTTP security headers on every response. Helmet's HSTS header alone does **not** enable HTTPS—TLS must be terminated at a reverse proxy or HTTPS server. When `NODE_ENV=production`, `server.js` sets `trust proxy` to `1` hop and redirects non-HTTPS requests (`301`) using `x-forwarded-proto`; adjust `trust proxy` to match your actual deployment topology.
- **XSS Hygiene**: Frontend source scan found no direct use of common dangerous HTML injection APIs (`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval`, `document.write`). React's default JSX escaping provides additional protection.

---

## Known Limitations

- **Limited Frontend Component Test Breadth**: Committed Jest/RTL tests currently cover `Login` (`5` tests); broader component unit tests for CRUD pages are not yet added.
- **No Multi-Tenant Isolation**: Users operate on a shared inventory dataset with role-based action permissions (`Admin` vs. `Staff`), not per-user data isolation.
- **On-Demand Analytics**: Dashboard charts fetch fresh aggregates on page load/refresh rather than pushed WebSocket/SSE updates.
- **Manual Backups**: `backupDb.js` creates local SQL dumps; automated scheduling and off-site retention must be configured externally.

---

## Folder Structure

```text
inventory-management-system/
├── backend/
│   ├── config/
│   │   └── db.js                  # MySQL connection pool (strict SQL mode compatible)
│   ├── controllers/               # Route handlers (auth, products, purchases, sales, etc.)
│   ├── middleware/
│   │   └── auth.js                # JWT verification & Admin role guard
│   ├── routes/                    # Express route definitions (/api/*)
│   ├── scripts/
│   │   ├── backupDb.js            # Cross-platform mysqldump backup utility
│   │   ├── fixDatabase.js         # Database repair helper
│   │   └── generateHashes.js      # Dev-only bcrypt hash generator
│   ├── tests/
│   │   └── inventory.test.js      # Committed Jest + Supertest integration suite (13 tests)
│   ├── utils/
│   │   ├── transaction.js         # Lock error helper & bounded transaction retry utility
│   │   └── validation.js          # Shared price, calendar date & duplicate ID helpers
│   ├── .env.example               # Environment variable template
│   ├── package.json
│   └── server.js                  # Express entry point & security middleware
├── database/
│   ├── schema.sql                 # Full MySQL schema, triggers & dev seed data
│   ├── Queries.sql                # Reference SQL queries
│   └── PasswordHashGenerator.sql  # SQL hash helper
├── docs/
│   └── screenshots/               # Captured UI screenshots (10 tabs)
├── frontend/
│   ├── e2e/
│   │   └── full_e2e.js            # Headless Chrome E2E verification script
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── api/axios.js           # Axios instance with JWT & auth-expiry interceptors
│   │   ├── components/
│   │   │   ├── Icons.js           # Zero-dependency stroke SVG icon set
│   │   │   └── Layout/            # Responsive Layout, Sidebar, Header
│   │   ├── context/AuthContext.js # Global auth state with /auth/me verification
│   │   ├── pages/                 # Landing, Login, Dashboard, CRUD pages
│   │   ├── App.js                 # Route definitions & Private/Admin guards
│   │   ├── App.test.js            # React Testing Library Login suite (5 tests)
│   │   └── index.css              # Global theme, responsive grid & focus styles
│   └── package.json
├── package.json                   # Root launcher scripts
└── README.md
```

---

## Database Schema

The `ims` database uses a **9-table relational schema** (MySQL 8.0.16+ recommended so `CHECK` constraints are enforced):

- **`Users`**: `Users_ID`, `Username` (unique), `Passwords` (bcrypt), `Roles` (`Admin` | `Staff`)
- **`Category`**: `Category_ID`, `Category_Name` (unique)
- **`Supplier`**: `Supplier_ID`, `Supplier_Name`, `Contact_Number` (10-digit unique)
- **`Customer`**: `Customer_ID`, `Customer_Name`, `Contact_Number` (10-digit unique, validated via `BEFORE INSERT` / `BEFORE UPDATE` triggers)
- **`Product`**: `Product_ID`, `Product_Name` (unique), `Unit_Price` (≥ 0), `Quantity_In_Stock` (≥ 0), `Reorder_Level`, `Category_ID` (`ON DELETE SET NULL`)
- **`Purchase` & `Purchase_Details`**: Purchase headers and line items (`Quantity_Purchased` > 0, `Purchase_Price` ≥ 0)
- **`Sales` & `Sales_Details`**: Sales headers and line items (`Quantity_Sold` > 0, `Selling_Price` ≥ 0), guarded by `check_stock_before_sale` trigger

---

## Prerequisites

- **Node.js** (v18+)
- **MySQL** (v8.0.16+ for enforced `CHECK` constraints)
- **npm** (bundled with Node.js)

---

## Setup & Installation

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/vishalinipg/inventory-management-system.git
cd inventory-management-system
npm run install:all
```

### 2. Initialize MySQL Database
`database/schema.sql` creates the `ims` database automatically (`CREATE DATABASE IF NOT EXISTS ims`).

**Option A — MySQL CLI:**
```sql
SOURCE /path/to/inventory-management-system/database/schema.sql;
```

**Option B — MySQL Workbench:**
Open `database/schema.sql` in a query tab and click **Execute** (lightning icon).

### 3. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and fill in your credentials:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=ims

JWT_SECRET=replace_with_strong_random_secret
JWT_EXPIRES_IN=24h
```

Generate a strong `JWT_SECRET` using Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

> **MySQL Troubleshooting**:
> - `ER_ACCESS_DENIED_ERROR`: Verify `DB_USER`, `DB_PASSWORD`, and privileges on `ims.*`.
> - `ECONNREFUSED`: Ensure the MySQL service is running on `localhost:3306`.

### 4. Run the Application
Start backend and frontend in separate terminals:
```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run backend

# Terminal 2 — Frontend (http://localhost:3000)
npm run frontend
```

---

## Default Credentials (Development Only)

> **Security Warning**: These seeded accounts are for **local development and demonstration only** (defined in `backend/scripts/generateHashes.js` and synchronized with `database/schema.sql`). Never deploy with default passwords.

| Username | Password | Role | Access Level |
| :--- | :--- | :--- | :--- |
| `admin` | `admin123` | `Admin` | Full access (including Categories, Users, & edit/delete mutations) |
| `staff1` | `staff123` | `Staff` | View inventory, create customers, record purchases & sales |
| `staff2` | `staff123` | `Staff` | View inventory, create customers, record purchases & sales |

---

## API Overview

| Resource | Base Path | Auth & Access |
| :--- | :--- | :--- |
| **Health** | `/api/health` | Public |
| **Auth** | `/api/auth` | Public (`/login`) · Protected (`/me`) · Admin (`/register`, `/users`) |
| **Dashboard** | `/api/dashboard` | Authenticated |
| **Products** | `/api/products` | Authenticated (`GET`) · Admin (`POST`, `PUT`, `DELETE`) |
| **Categories** | `/api/categories` | Authenticated (`GET`) · Admin (`POST`, `PUT`, `DELETE`) |
| **Suppliers** | `/api/suppliers` | Authenticated (`GET`) · Admin (`POST`, `PUT`, `DELETE`) |
| **Customers** | `/api/customers` | Authenticated (`GET`, `POST`, `PUT`) · Admin (`DELETE`) |
| **Purchases** | `/api/purchases` | Authenticated (`GET`, `POST`) · Admin (`PUT`, `DELETE`) |
| **Sales** | `/api/sales` | Authenticated (`GET`, `POST`) · Admin (`PUT`, `DELETE`) |

---

## Maintenance, Backups & Restore

Create a timestamped MySQL backup under `database/backups/` (requires `mysqldump` on `PATH`):
```bash
cd backend
node scripts/backupDb.js
```
> *Note*: `backupDb.js` passes `DB_PASSWORD` to `mysqldump` via the `MYSQL_PWD` environment variable so it does not appear in process command-line arguments. For stronger production secret management, consider MySQL option files (`~/.my.cnf` with `0600` permissions) or a dedicated secrets manager.

Restore a backup file via the MySQL CLI:
```bash
mysql -h localhost -u root -p ims < database/backups/<backup-file>.sql
```

Build the React frontend for production:
```bash
cd frontend
npm run build
```

---

## Screenshots

### 1. Landing Page
![Landing Page](docs/screenshots/landing-page.png)

### 2. Login
![Login](docs/screenshots/login.png)

### 3. Dashboard
![Dashboard](docs/screenshots/dashboard.png)

### 4. Products
![Products](docs/screenshots/products.png)

### 5. Categories *(Admin)*
![Categories](docs/screenshots/categories.png)

### 6. Suppliers
![Suppliers](docs/screenshots/suppliers.png)

### 7. Customers
![Customers](docs/screenshots/customers.png)

### 8. Purchases
![Purchases](docs/screenshots/purchases.png)

### 9. Sales
![Sales](docs/screenshots/sales.png)

### 10. Users *(Admin)*
![Users](docs/screenshots/users.png)

---

## Roadmap

- Optimistic concurrency control (`version` column) to prevent silent overwrites on concurrent edits
- Broader frontend component & Playwright E2E coverage (CRUD, purchases, sales)
- Inventory movement ledger (full stock-in / stock-out audit trail)
- GitHub Actions CI & live hosted demo deployment

---

## License

This project is licensed under the [MIT License](https://github.com/vishalinipg/inventory-management-system/blob/main/LICENSE).

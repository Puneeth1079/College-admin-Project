# College Administration Management System

A complete, beginner-friendly full-stack web application for managing college student records, faculty directories, and institutional analytics using **Node.js**, **Express.js**, **MongoDB**, **Mongoose**, **HTML5**, **CSS3**, and **Vanilla JavaScript (Fetch API)**.

---

## 1. Objectives

- Demonstrate full-stack MVC-inspired backend architecture (Models, Controllers, Routes, Middleware).
- Design normalized MongoDB document schemas with strict validation and timestamps using Mongoose.
- Build a RESTful JSON API with search, filtering, range queries, allowlisted sorting, and pagination.
- Implement secure administrator authentication using `bcryptjs`, JWT inside an `HttpOnly` cookie, CORS allowlisting, and CSRF token verification.
- Integrate a responsive multi-page Vanilla JavaScript frontend communicating with the backend via the Fetch API.
- Validate end-to-end functionality with a repeatable automated API test script.

---

## 2. Features

### Security & Authentication
- Administrator login (`POST /api/auth/login`), session check (`GET /api/auth/me`), and logout (`POST /api/auth/logout`).
- Passwords hashed with `bcryptjs` (salt rounds: 12); password hashes are never returned in API responses.
- JWT stored in an `HttpOnly`, `SameSite=Lax` cookie (`ca_token`) rather than `localStorage` or `sessionStorage`.
- Double-submit CSRF token (`ca_csrf` + `X-CSRF-Token` header) and `Origin`/`Referer` validation on mutating requests.
- Route protection middleware confirming administrator role on all Student, Faculty, and Dashboard APIs.

### Student Management
- Full CRUD operations (`POST`, `GET`, `PUT`, `DELETE`).
- Case-insensitive search across Student ID, name, and email.
- Multi-criteria filtering by Department, Year, Semester, Status, CGPA range, and Attendance range.
- Allowlisted sorting, pagination, total count display, and CSV export with formula-injection neutralization.
- Academic performance badges (CGPA thresholds) and attendance progress indicators.

### Faculty Management
- Full CRUD operations (`POST`, `GET`, `PUT`, `DELETE`).
- Case-insensitive search across Faculty ID, name, and email.
- Filtering by Department, Designation, Status, and Experience range.
- Department Head highlighting, subject chips, salary formatting, sorting, pagination, and safe CSV export.

### Dashboard & User Experience
- Real-time MongoDB aggregation metrics (totals, active/graduated counts, average CGPA, average attendance).
- Interactive Chart.js visualizations (Students by Department, Faculty by Department, Year Distribution, Status Distribution).
- Recent Student and Faculty summary tables.
- Collapsible sidebar, responsive mobile drawer, Light/Dark theme persistence, toast notifications, loading spinners, and accessible confirmation modals.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript, Chart.js (CDN v4.4.4) |
| API Communication | JavaScript Fetch API (`credentials: 'include'`) |
| Backend | Node.js, Express.js (CommonJS) |
| Database & ODM | Local MongoDB (`college_admin_db`), Mongoose |
| Authentication | `jsonwebtoken` (JWT), `bcryptjs` |
| Configuration & CORS | `dotenv`, `cors` |
| Dev & Inspection Tools | `nodemon`, MongoDB Compass, VS Code Live Server |

---

## 4. System Architecture

How requests flow end to end:

1. **Frontend (HTML + JS + Fetch API):** Each protected page runs `requireAdminAuth()` in `frontend/js/common.js`, calling `GET /api/auth/me` with `credentials: 'include'`. Subsequent actions call `/api/students`, `/api/faculty`, or `/api/dashboard/stats` with the `X-CSRF-Token` header on mutating requests.
2. **Express Server (`backend/server.js`):** Configures CORS for allowed local origins, parses JSON bodies, mounts route modules, and registers `notFoundHandler` and `errorHandler`.
3. **Middleware (`backend/middleware/`):** `authMiddleware.js` verifies the `ca_token` JWT cookie, confirms the user exists in MongoDB with `role === 'admin'`, and checks CSRF headers on `POST`/`PUT`/`DELETE`. `errorMiddleware.js` converts Mongoose validation, cast, and duplicate-key errors into clean HTTP status codes.
4. **Routes (`backend/routes/`):** Map HTTP methods and endpoints to controller functions.
5. **Controllers (`backend/controllers/`):** Validate/allowlist incoming fields, build safe MongoDB filters/aggregations, execute Mongoose operations, and return standardized JSON payloads.
6. **Models (`backend/models/`):** Enforce field types, enums, regex formats, numeric bounds, and unique indexes in MongoDB collections (`students`, `faculties`, `users`).

---

## 5. Folder Structure

```text
college-admin/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── dashboardController.js
│   │   ├── facultyController.js
│   │   └── studentController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorMiddleware.js
│   ├── models/
│   │   ├── faculty.js
│   │   ├── student.js
│   │   └── user.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── facultyRoutes.js
│   │   └── studentRoutes.js
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── js/
│   │   ├── add-faculty.js
│   │   ├── add-student.js
│   │   ├── auth.js
│   │   ├── common.js
│   │   ├── config.js
│   │   ├── dashboard.js
│   │   ├── edit-faculty.js
│   │   ├── edit-student.js
│   │   ├── faculty-details.js
│   │   ├── faculty.js
│   │   ├── student-details.js
│   │   └── students.js
│   ├── style/
│   │   └── style.css
│   ├── about.html
│   ├── add-faculty.html
│   ├── add-student.html
│   ├── dashboard.html
│   ├── edit-faculty.html
│   ├── edit-student.html
│   ├── faculty-details.html
│   ├── faculty.html
│   ├── index.html
│   ├── login.html
│   ├── student-details.html
│   └── students.html
├── tests/
│   └── api-test.js
└── README.md
```

---

## 6. Database Configuration & Schemas

- **Database name:** `college_admin_db`
- **Collections:** `students`, `faculties`, `users`

### Student Schema (`backend/models/student.js`)
- `studentId` (String, required, unique, trimmed)
- `firstName`, `lastName` (String, required, trimmed)
- `email` (String, required, unique, valid email)
- `phone` (String, required, 7–15 digits phone format)
- `gender` (Enum: `Male`, `Female`, `Other`, `Prefer not to say`)
- `dateOfBirth` (Date, required, past date)
- `department` (Enum: `Computer Science and Engineering`, `Information Technology`, `Electronics and Communication Engineering`, `Electrical and Electronics Engineering`, `Mechanical Engineering`, `Civil Engineering`)
- `course` (String, required)
- `year` (Integer 1–4), `semester` (Integer 1–8)
- `admissionDate` (Date, required)
- `cgpa` (Number 0–10), `attendance` (Number 0–100)
- `address` (String, optional)
- `status` (Enum: `Active`, `Graduated`, `Inactive`)
- `createdAt`, `updatedAt` (Mongoose timestamps)

### Faculty Schema (`backend/models/faculty.js`)
- `facultyId` (String, required, unique, trimmed)
- `firstName`, `lastName` (String, required, trimmed)
- `email` (String, required, unique, valid email)
- `phone` (String, required, 7–15 digits phone format)
- `gender` (Enum: `Male`, `Female`, `Other`, `Prefer not to say`)
- `department` (Same 6 predefined engineering departments)
- `designation` (Enum: `Professor`, `Associate Professor`, `Assistant Professor`, `Lecturer`, `Head of Department`)
- `qualification` (String, required), `specialization` (String, optional)
- `experience` (Number >= 0), `joiningDate` (Date, required)
- `subjects` (Array of Strings), `salary` (Number >= 0)
- `status` (Enum: `Active`, `On Leave`, `Inactive`)
- `createdAt`, `updatedAt` (Mongoose timestamps)

---

## 7. API Endpoint Documentation

### System & Authentication

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| GET | `/api/health` | No | Server and MongoDB connection status |
| POST | `/api/auth/login` | No | Authenticate admin and set HttpOnly cookie |
| GET | `/api/auth/me` | Yes | Retrieve current admin profile and CSRF token |
| POST | `/api/auth/logout` | No | Clear session cookies |

### Students

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| POST | `/api/students` | Yes | Create a student record |
| GET | `/api/students` | Yes | List students (`search`, `department`, `year`, `semester`, `status`, `minCgpa`, `maxCgpa`, `minAttendance`, `maxAttendance`, `sortBy`, `sortOrder`, `page`, `limit`) |
| GET | `/api/students/:id` | Yes | Get single student by ObjectId |
| PUT | `/api/students/:id` | Yes | Update student by ObjectId |
| DELETE | `/api/students/:id` | Yes | Delete student by ObjectId |

### Faculty & Dashboard

| Method | Endpoint | Auth Required | Description |
|---|---|---|---|
| POST | `/api/faculty` | Yes | Create a faculty record |
| GET | `/api/faculty` | Yes | List faculty (`search`, `department`, `designation`, `status`, `minExperience`, `maxExperience`, `sortBy`, `sortOrder`, `page`, `limit`) |
| GET | `/api/faculty/:id` | Yes | Get single faculty member by ObjectId |
| PUT | `/api/faculty/:id` | Yes | Update faculty member by ObjectId |
| DELETE | `/api/faculty/:id` | Yes | Delete faculty member by ObjectId |
| GET | `/api/dashboard/stats` | Yes | Dynamic MongoDB aggregations & recent records |

---

## 8. Setup, Seeding & Running the Project

### Prerequisites
- Node.js (v18+ recommended)
- Local MongoDB Server running on `127.0.0.1:27017`
- VS Code with Live Server extension (or any local static file server)

### 1. Install Backend Dependencies
```bash
cd college-admin/backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in a secure random `JWT_SECRET` and your demo admin credentials:
```bash
cp .env.example .env
```
Ensure `PORT=5001` and `MONGO_URI=mongodb://127.0.0.1:27017/college_admin_db`.

### 3. Seed Sample Database Records
```bash
npm run seed
```
This safely inserts 1 administrator (from `ADMIN_EMAIL` and `ADMIN_PASSWORD`), 20 sample students, and 10 sample faculty members without duplicating or deleting existing records.

### 4. Start the Backend Server
```bash
# Development mode (auto-restarts with nodemon)
npm run dev

# Or production mode
npm start
```
Backend API URL: `http://127.0.0.1:5001/api` (Health check: `http://127.0.0.1:5001/api/health`).

### 5. Start the Frontend (VS Code Live Server)
1. Open `college-admin/frontend` in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.
3. If Live Server runs on port `5500`, open `http://127.0.0.1:5500/index.html` (or match the `ALLOWED_ORIGINS` list in `backend/.env`).
4. Click **Admin Login** and sign in using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured in `backend/.env`.

### 6. Run API Tests
With MongoDB and the backend server running on port 5001:
```bash
cd college-admin/backend
npm test
```
Or directly:
```bash
node college-admin/tests/api-test.js
```

---

## 9. Troubleshooting

- **MongoDB connection failed (`ECONNREFUSED`):** Ensure the local MongoDB service (`MongoDB`) is running on `127.0.0.1:27017`.
- **Port 5001 already in use:** Stop any other process listening on port 5001 or update `PORT` in `backend/.env` and `frontend/js/config.js`.
- **Login succeeds but protected pages redirect back to `login.html`:** Ensure the frontend hostname matches the API hostname (use `http://127.0.0.1:5500` with `http://127.0.0.1:5001`, or `http://localhost:5500` with `http://localhost:5001`, and verify that origin is listed in `ALLOWED_ORIGINS` in `backend/.env`).
- **CORS error in browser console:** Add your exact frontend origin (e.g. `http://127.0.0.1:5501`) to `ALLOWED_ORIGINS` in `backend/.env` and restart the backend server.

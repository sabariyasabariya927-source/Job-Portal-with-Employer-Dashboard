# Job Portal with Employer Dashboard

A full-stack **Job Portal and Employer Dashboard** built with **React**, **Java 21 / Spring Boot 3.2.5**, **TiDB Cloud (MySQL)**, **JWT + Spring Security**, and **Resend Email API**.

It supports three role-based workflows — **Admin**, **Employer**, and **Job Seeker** — with responsive dashboards, row-level authorization, non-blocking registration with email verification fallback, resume PDF upload/viewing, and job application tracking.

---

## Live Deployments

- **Frontend (Netlify):** https://magenta-platypus-752473.netlify.app
- **Backend API (Render — configured default):** https://job-portal-backend-932n.onrender.com

> Set `REACT_APP_API_URL` in Netlify if your backend runs on a different Render URL.

---

## Features

### Authentication & Security
- BCrypt password hashing (`PasswordService`) with automatic upgrade on login for legacy non-BCrypt rows.
- Stateless **HS256 JWT** authentication signed with `JWT_SECRET` (environment variable) and validated via Spring Security filter chain.
- Strict **role-based access control (RBAC)** and **row-level ownership checks** across controllers (`ADMIN`, `EMPLOYER`, `JOBSEEKER`).
- **Non-blocking registration**: if email delivery fails, the user account is still created safely (unverified), never deleted and never falsely marked verified, with a **Resend Verification** flow and **Admin manual verify** option.
- Forgot password & expiring reset token flow (15-minute expiry).
- Centralized CORS configuration restricted to configured origins (`CORS_ALLOWED_ORIGINS`).
- Protected frontend routes (`ProtectedRoute` + `AuthContext`) with automatic `401` logout/redirect.

### Job Seeker
- Register, verify email, log in, reset forgotten password.
- Automatic, idempotent `jobseekers` profile creation linked via `userid`.
- Search and filter available jobs.
- Create/update resume details and upload/view PDF resumes via authenticated endpoint.
- Apply for jobs (duplicate application prevention with HTTP `409`).
- Track submitted application statuses.

### Employer
- Register, verify email, log in.
- Automatic, idempotent `employers` profile creation with column-length validation.
- Create, edit, and delete **own** job postings (category selection loaded from `/api/categories`).
- Scoped dashboard stats and applicants list for **own** jobs only.
- View applicant details and PDF resumes securely.
- Update applicant status (`Applied`, `Under Review`, `Shortlisted`, `Rejected`).

### Admin
- Responsive sidebar layout (mobile drawer toggle on screens `<= 768px`).
- Dashboard overview cards (Total Users, Jobs, Applications, Companies).
- View registered users with real `Verified` / `Pending` badges and **Verify** action (`PATCH /api/users/{id}/verify`).
- View jobs, applications, companies, and platform reports.
- Delete applications.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, React Router v6, Axios, HTML5, CSS3 |
| Backend | Java 21, Spring Boot 3.2.5, Spring Security, Spring Data JPA |
| Database | TiDB Cloud (MySQL-compatible, TLS `sslMode=REQUIRED`) |
| Email | Resend HTTP API (`RESEND_API_KEY`) |
| Testing | JUnit 5 + Mockito (backend), React Testing Library (frontend) |
| Deployment | Netlify (frontend), Render + Docker (backend) |

---

## Project Structure

```text
.
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   ├── .env.example
│   └── src/
│       ├── main/java/com/jobportal/backend/
│       │   ├── BackendApplication.java      # Env validation initializer
│       │   ├── WebConfig.java               # Centralized CORS config
│       │   ├── controller/                  # REST API controllers
│       │   ├── entity/                      # JPA entities mapped to TiDB tables
│       │   ├── repository/                  # Spring Data repositories
│       │   ├── security/                    # JWT service, filter, SecurityConfig
│       │   └── service/                     # Business logic & Resend email service
│       ├── main/resources/application.properties
│       └── test/java/com/jobportal/backend/ # JUnit 5 security, workflow & validation tests
├── jobportal-frontend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── App.js                           # Routes + AuthProvider + ProtectedRoute
│       ├── config/api.js                    # API base URL, Bearer interceptor, PDF viewer
│       ├── context/AuthContext.js           # Client auth state
│       ├── components/ProtectedRoute.js     # Role-based route guard
│       ├── AdminLayout.css                  # Responsive admin sidebar & grid styles
│       ├── Login.js / Register.js / ForgotPassword.js / ResetPassword.jsx
│       ├── SeekerDashboard.js / EmployerDashboard.js
│       └── AdminDashboard.js / Sidebar.js / Users.js / Jobs.js / Applications.js / Companies.js / Reports.js / Settings.js
├── netlify.toml
└── README.md
```

---

## Environment Variables

Never commit `.env` files or real credentials. See [`backend/.env.example`](backend/.env.example) and [`jobportal-frontend/.env.example`](jobportal-frontend/.env.example).

### Backend (Render / Local)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DB_HOST` | Yes | — | TiDB Cloud / MySQL hostname |
| `DB_PORT` | No | `4000` | Database port |
| `DB_NAME` | No | `jobportal` | Database name |
| `DB_USERNAME` | Yes | — | Database username |
| `DB_PASSWORD` | Yes | — | Database password |
| `DB_SSL_MODE` | No | `REQUIRED` | TLS mode for JDBC URL |
| `DDL_AUTO` | No | `update` | Set `none` in production on TiDB Cloud |
| `SHOW_SQL` | No | `false` | Hibernate SQL logging |
| `PORT` | No | `8080` | Server port (injected by Render) |
| `JWT_SECRET` | Yes (prod) | Ephemeral key | Strong 32+ char secret for HS256 JWT signing |
| `RESEND_API_KEY` | For email | — | Resend API key for verification & password reset emails |
| `APP_MAIL_FROM` | No | `Job Portal <onboarding@resend.dev>` | Verified sender address in Resend |
| `APP_BACKEND_URL` | No | `https://job-portal-backend-932n.onrender.com` | Public backend URL used in verification links |
| `APP_FRONTEND_URL` | No | `https://magenta-platypus-752473.netlify.app` | Public frontend URL used in redirects/reset links |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:3000,https://magenta-platypus-752473.netlify.app` | Comma-separated allowed origins |

### Frontend (Netlify / Local)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `REACT_APP_API_URL` | Recommended | `https://job-portal-backend-932n.onrender.com` | Backend API base URL |

---

## Local Setup

### Backend
```bash
cd backend
# Copy .env.example and export the required environment variables
mvn spring-boot:run
```

Run backend unit tests and packaging:
```bash
mvn -f backend/pom.xml test
mvn -f backend/pom.xml clean package -DskipTests
```

### Frontend
```bash
cd jobportal-frontend
cp .env.example .env.local   # Edit REACT_APP_API_URL if pointing to local backend
npm install
npm start
```

Run frontend tests and production build (matching Netlify `CI=true`):
```bash
CI=true npm --prefix jobportal-frontend test -- --watchAll=false
CI=true npm --prefix jobportal-frontend run build
```

---

## Key REST API Endpoints

### Public
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/users/register` | Register a Job Seeker or Employer account |
| `POST` | `/api/users/login` | Authenticate and receive HS256 JWT |
| `GET` | `/api/users/verify?token=...` | Verify email address via link |
| `POST` | `/api/users/resend-verification` | Resend verification email |
| `POST` | `/api/users/forgot-password` | Request password reset email |
| `POST` | `/api/users/reset-password` | Reset password with valid token |
| `GET` | `/api/jobs`, `/api/jobs/{id}` | Browse job postings |
| `GET` | `/api/categories`, `/api/categories/{id}` | Browse job categories |
| `GET` | `/api/companies`, `/api/companies/{id}` | Browse companies |

### Authenticated / Role-Protected (requires `Authorization: Bearer <token>`)
| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/me` | Any authenticated | Current user details & profile ID |
| `GET` | `/api/users` | `ADMIN` | List all users |
| `PATCH` | `/api/users/{id}/verify` | `ADMIN` | Manually verify a pending user account |
| `POST`/`PUT`/`DELETE` | `/api/jobs/**` | `EMPLOYER` (own), `ADMIN` | Manage job postings |
| `GET`/`PUT` | `/api/employers/**` | `EMPLOYER` (own), `ADMIN` | Employer profile lookup/update |
| `GET`/`PUT` | `/api/jobseekers/**` | `JOBSEEKER` (own), `EMPLOYER`/`ADMIN` (GET) | Job seeker profile lookup/update |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/resumes/**` | `JOBSEEKER` (own), `EMPLOYER` (applicants), `ADMIN` | Manage & stream PDF resumes |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/applications/**` | `JOBSEEKER` (own), `EMPLOYER` (own jobs), `ADMIN` | Submit, view, update status, delete applications |
| `POST`/`PUT`/`DELETE` | `/api/categories/**` | `ADMIN` | Manage job categories |
| `POST`/`PUT`/`DELETE` | `/api/companies/**` | `EMPLOYER` (own), `ADMIN` | Manage company profiles |

Direct unauthenticated access to `/uploads/**` is blocked; resume PDFs are served through `GET /api/resumes/{id}/view` with JWT authorization.

---

## Database Tables (`jobportal`)

`users` · `jobseekers` · `employers` · `companies` · `categories` · `jobs` · `resumes` · `applications`

In production on TiDB Cloud, keep `DDL_AUTO=none` to prevent Hibernate from attempting schema alterations against existing primary keys.

---

## Deployment Notes

- **Render (Backend):** Builds from `backend/Dockerfile`. Configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DDL_AUTO=none`, `JWT_SECRET`, `RESEND_API_KEY`, `APP_MAIL_FROM` (if using a custom verified domain), `APP_BACKEND_URL`, `APP_FRONTEND_URL`, and `CORS_ALLOWED_ORIGINS`.
- **Netlify (Frontend):** Configured via [`netlify.toml`](netlify.toml) (`base = "jobportal-frontend"`, `command = "npm run build"`, `publish = "build"`). Set `REACT_APP_API_URL` in Netlify environment variables.

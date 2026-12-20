# DocGuard

DocGuard is a web application for securely managing documents. The repository contains a React frontend, a Node.js/Express REST API, and the MySQL database schema used by the application.

## Contents

```text
.
├── backend/                 # Express API, authentication, file and access services
├── frontend/                # React single-page application
├── database/
│   └── schema.sql           # MySQL schema (copied from the supplied schema)
├── .gitignore
└── README.md
```

## Features represented in this codebase

- User registration and login with JWT-based authentication.
- Role-protected user and administrator routes.
- Document upload, listing, viewing/download workflows and file metadata.
- File access rules and access requests, including expiry and location-related fields.
- Audit logs, feedback, security alerts and anomaly-related administration.
- Document signature, watermark and encryption utilities.
- Local storage support and optional Azure Blob Storage integration.
- Optional SMTP-based email delivery for OTP-related workflows.
- Admin dashboard endpoints for users, documents, logs, storage, evaluations and security information.
- Evaluation result storage and admin endpoints for metric summaries and date-grouped time-series data.

The exact availability of a feature depends on its configuration and the data present in the database. Evaluation charts can only show meaningful trends after evaluation records have been written to `evaluation_results`.

## Technology stack

### Frontend

- React 18 and Create React App (`react-scripts`)
- React Router
- Axios
- Tailwind CSS
- React Leaflet / Leaflet and Google Maps React integration

### Backend

- Node.js and Express
- MySQL with `mysql2`
- JWT authentication and `bcryptjs` password hashing
- Multer file uploads
- Azure Blob Storage SDK (optional)
- Nodemailer (optional SMTP)
- PDF/image processing libraries including `pdf-lib`, `sharp` and `jimp`

### Database

- MySQL with `utf8mb4`
- Schema: [`database/schema.sql`](database/schema.sql)

## Prerequisites

Install the following before running the project:

- Node.js (use a currently supported LTS release) and npm.
- MySQL 8.0 or a compatible MySQL release supporting the JSON and InnoDB features used by the schema.
- Git (for cloning and version control).

Azure Blob Storage and SMTP credentials are optional. The application can be configured to use local file storage and the mailer has a console fallback when SMTP is not configured.

## 1. Clone the repository

```bash
git clone https://github.com/<your-account>/<your-repository>.git
cd <your-repository>
```

## 2. Create the database

Create the database and tables by importing the supplied schema:

```bash
mysql -u root -p < database/schema.sql
```

The script creates and selects the `docguard` database. It defines users, files, access rules and requests, logs, feedback, signatures, watermarks, verification records, evaluation results, location access, storage settings and security alerts.

Create a dedicated MySQL user and grant it access to `docguard` rather than using the MySQL root account for the application. For example, run the following in a MySQL session and replace the example password with a strong unique value:

```sql
CREATE USER 'docguard_user'@'localhost' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX
ON docguard.* TO 'docguard_user'@'localhost';
FLUSH PRIVILEGES;
```

Adjust host permissions to match where the backend runs. Do not commit real database credentials.

## 3. Configure the backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and set at least:

| Variable | Purpose |
|---|---|
| `PORT` | API port (default `5000`) |
| `NODE_ENV` | Runtime environment, e.g. `development` or `production` |
| `DB_HOST` | MySQL hostname |
| `DB_USER` | MySQL application username |
| `DB_PASS` | MySQL application password |
| `DB_NAME` | Database name, normally `docguard` |
| `DB_CONNECTION_LIMIT` | MySQL connection pool size |
| `JWT_SECRET` | Long, random signing secret (at least 32 characters) |
| `JWT_EXPIRES_IN` | JWT lifetime (default example: `1h`) |
| `FRONTEND_URL` | Allowed frontend origin; comma-separated origins are supported by the API |
| `TRUST_PROXY` | Set to `true` only when correctly deployed behind a trusted reverse proxy |
| `MAX_UPLOAD_BYTES` | Maximum upload size in bytes |
| `ALLOWED_FILE_EXTENSIONS` | Comma-separated allowed upload extensions |

Optional integrations:

- Azure: `AZURE_STORAGE_CONNECTION_STRING` and `AZURE_CONTAINER_NAME`.
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM`.
- OTP diagnostics: keep `OTP_DEBUG=false` outside local development.

Install dependencies and start the API:

```bash
npm install
npm run dev
```

For a normal start:

```bash
npm start
```

The API listens on the configured port. Useful basic endpoints are `GET /` and `GET /health`.

## 4. Create an administrator account

The backend includes a helper script to create an admin account. Run it from the `backend` directory after configuring `.env` and importing the schema:

```bash
npm run create-admin -- admin@example.com 'Use-A-Strong-Password-At-Least-12-Chars' 'Project Admin'
```

The script requires a password of at least 12 characters and stores a bcrypt hash. Do not put real passwords in shell history or public documentation; use a secure local method when creating production credentials.

New public registrations are created through the normal registration endpoint and should not be assumed to have administrator privileges.

## 5. Configure and run the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env
```

Set `REACT_APP_API_BASE` in `frontend/.env` to the backend base URL, for local development:

```dotenv
REACT_APP_API_BASE=http://localhost:5000
```

Then install dependencies and start React:

```bash
npm install
npm start
```

The development frontend normally opens at `http://localhost:3000`. Ensure the same origin is included in the backend `FRONTEND_URL` setting.

Create an optimized frontend build with:

```bash
npm run build
```

## API route overview

The backend mounts these route groups at the root API origin:

| Route prefix | Purpose |
|---|---|
| `/auth` | Registration, login, profile and admin user management |
| `/files` | Document/file operations |
| `/access` | Access rules and access requests |
| `/logs` | Audit log endpoints |
| `/admin` | Admin-only dashboard, storage, documents, evaluation and metric endpoints |
| `/security` | Security-related routes |
| `/feedback` | Feedback and replies |

Most protected routes require a bearer token in the `Authorization` header. Administrator endpoints additionally require the authenticated user's role to be `admin`.

### Evaluation and chart data

The dashboard evaluation APIs include:

- `GET /admin/evaluations` — recent evaluation records.
- `GET /admin/evaluations/stats/summary?days=7` — aggregates metric counts, averages, minima and maxima for the requested date window (1–365 days), along with related log/geofence summaries.
- `GET /admin/evaluations/stats/timeseries/:metric?days=7` — daily average and count for a selected `metric_key`.
- `GET /admin/metrics/:metric_key/drilldown` — recent records for a metric.
- `GET /admin/metrics/encryption`, `/admin/metrics/geofencing`, `/admin/metrics/watermarking`, `/admin/metrics/signature` and `/admin/metrics/health` — feature-level metric endpoints.
- `POST /admin/evaluations/client` — records a client-side evaluation metric.

These routes are protected by authentication and the admin role. To populate charts, run the evaluation scripts or use the application's evaluation workflows so that rows exist in the `evaluation_results` table. The dashboard cannot infer evaluation results when that table is empty.

## Evaluation scripts

The backend includes numbered evaluation scripts under `backend/scripts/` for encryption performance, signature verification, watermark robustness, access control, anomaly detection and report generation. There are also supporting/manual test scripts and sample files in `backend/scripts/test_samples/`.

Run scripts from the backend directory and inspect each script before executing it, especially in production environments. Some scripts may process local sample files, write report files, or require a configured database or external service. The admin API also exposes an allow-listed evaluation runner for selected scripts.

## File storage

Local uploads are stored under `backend/uploads/` and are intentionally ignored by Git. The repository includes `backend/uploads/.gitkeep` so the directory exists in a fresh checkout. Do not commit user documents or other uploaded content.

Azure Blob Storage is optional. Configure its connection string and container name in the backend environment to enable it, then use the admin storage controls where appropriate.

## Security and deployment notes

- Never commit `.env` files, passwords, JWT secrets, SMTP credentials, Azure connection strings, private keys or real user documents.
- Use HTTPS in production and configure CORS `FRONTEND_URL` to only the required frontend origins.
- Use a strong, unique `JWT_SECRET`; rotate it if it is exposed.
- Use a dedicated least-privilege database account.
- Set upload size and extension restrictions deliberately for your deployment.
- Configure `TRUST_PROXY` only when the app is behind a trusted proxy.
- Configure real SMTP for reliable OTP/email delivery; the development fallback logs mail contents to the backend console and must not be treated as production email delivery.
- Review the deployment platform's persistent-storage requirements if using local uploads. Ephemeral application filesystems are not suitable for durable user documents.
- Back up the MySQL database and any configured document storage.
- Do not publish evaluation outputs if they contain sensitive data from real documents or users; review the files in `backend/evaluation_results/` before making the repository public.

## GitHub upload

The repository-level `.gitignore` excludes environment files, dependencies, build output, logs, local uploads and common operating-system/editor files. The `.env.example` files are intentionally included as configuration templates.

Before pushing, review the staged files:

```bash
git status
git add .
git status
```

Then commit and push:

```bash
git commit -m "Initial DocGuard project"
git branch -M main
git remote add origin https://github.com/<your-account>/<your-repository>.git
git push -u origin main
```

If the GitHub repository already has commits, follow GitHub's instructions for connecting an existing local repository and resolve any history conflicts before pushing.

## Troubleshooting

- **Backend exits because DB variables are missing:** confirm `backend/.env` exists and contains `DB_HOST`, `DB_USER`, `DB_PASS` and `DB_NAME`.
- **Database connection refused:** confirm MySQL is running and the host, port (if customized), credentials and grants are correct.
- **Browser CORS error:** set `FRONTEND_URL` to the exact frontend origin and restart the backend.
- **Frontend cannot reach the API:** verify `REACT_APP_API_BASE` and that the backend is running.
- **Admin dashboard returns 403:** log in using an account whose `users.role` is `admin`.
- **Evaluation charts are empty:** confirm `evaluation_results` contains rows in the selected date range and that the selected metric key matches the stored `metric_key` values.
- **Azure storage unavailable:** check the connection string, container name and Azure permissions; local storage remains the fallback configuration.

## License

No license file is included. Add a license before distributing or accepting external contributions, and choose terms that reflect the project's ownership and intended use.

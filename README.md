# DocGuard – Secure Document Management System

DocGuard is a web application for securely managing, protecting, and sharing digital documents. It provides a centralized document management platform with authentication, role-based access control, geolocation-based restrictions, digital signatures, document watermarking, verification, and security monitoring.

The repository contains a React frontend, a Node.js/Express REST API, and the MySQL-compatible database schema used by the application.

## Contents

```text
.
├── backend/                 # Express API, authentication and document services
├── frontend/                # React single-page application
├── database/
│   └── schema.sql           # MySQL database schema
├── .gitignore
└── README.md
```

## Features

- **User Authentication:** User registration and login with JWT-based authentication.
- **Role-Based Access Control:** Role-protected user and administrator routes.
- **Document Management:** Upload, list, view, download, and manage documents.
- **Geolocation-Based Restrictions:** Restrict document access based on geographical location and configured location-access rules.
- **Document Access Rules:** Manage document permissions, access requests, expiry, and location-related restrictions.
- **Digital Signatures:** Document signing and signature verification utilities.
- **Document Watermarking:** Apply watermarks to documents for additional protection.
- **Document Verification:** Maintain document verification records and related information.
- **Audit Logging:** Record application activities and document-related events.
- **Security Monitoring:** Security alerts and anomaly-related administration.
- **Admin Dashboard:** Manage users, documents, logs, storage, evaluations, and security information.
- **Evaluation and Analytics:** Store evaluation results and display metric summaries and time-series information.
- **Feedback Management:** Allow users to submit feedback and administrators to manage responses.
- **File Storage:** Local file storage support and optional Azure Blob Storage integration.
- **Email Integration:** Optional SMTP-based email delivery for OTP-related workflows.

The exact availability of optional features depends on application configuration and the data present in the database.

## Technology Stack

### Frontend

- React 18
- JavaScript
- React Router
- Axios
- Tailwind CSS
- React Leaflet / Leaflet
- Google Maps React integration

### Backend

- Node.js
- Express.js
- REST API
- MySQL2 Promise API (`mysql2/promise`)
- JSON Web Token (JWT)
- bcryptjs
- Multer
- Nodemailer
- Azure Blob Storage SDK (optional)
- pdf-lib
- sharp
- jimp

### Database

- MySQL
- TiDB Cloud (cloud-hosted MySQL-compatible database)
- utf8mb4 character encoding
- InnoDB storage engine

### Deployment and Hosting

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Cloud Database | TiDB Cloud |
| Source Code | GitHub |

## Prerequisites

Install the following before running the project locally:

- Node.js (currently supported LTS version)
- npm
- MySQL 8.0 or a compatible MySQL database
- Git

Azure Blob Storage and SMTP credentials are optional.

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/siddheshmhatre174-sys/DocGuard.git
cd DocGuard
```

### 2. Database Setup

Create the database and tables using the supplied schema.

Using MySQL command line:

```bash
mysql -u root -p < database/schema.sql
```

Alternatively, import the schema using MySQL Workbench.

The schema includes tables for:

- Users
- Files
- Access rules
- Access requests
- Audit logs
- Feedback
- Document signatures
- Document watermarks
- Document verifications
- Evaluation results
- User location access
- Storage settings
- Security alerts

The database script creates and selects the `docguard` database.

For application use, create a dedicated database user with appropriate permissions rather than using the MySQL root account.

Example:

```sql
CREATE USER 'docguard_user'@'localhost'
IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX
ON docguard.* TO 'docguard_user'@'localhost';

FLUSH PRIVILEGES;
```

Adjust the database host permissions according to your environment.

### 3. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file using the supplied environment template, if available:

```bash
cp .env.example .env
```

Configure the backend environment variables:

```env
NODE_ENV=development
PORT=5000

FRONTEND_URL=http://localhost:3000

JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1h

DB_HOST=localhost
DB_PORT=3306
DB_USER=docguard_user
DB_PASS=your_database_password
DB_NAME=docguard
DB_SSL=false
DB_CONNECTION_LIMIT=10

TRUST_PROXY=false
MAX_UPLOAD_BYTES=20971520
OTP_DEBUG=false
```

Update the values according to your local database configuration.

Install and start the backend:

```bash
npm start
```

For development, if the development script is available:

```bash
npm run dev
```

The backend listens on the configured port.

Basic endpoints:

- `GET /`
- `GET /health`

### 4. Create an Administrator Account

The backend includes an administrator account creation helper.

After configuring the backend environment and database, run:

```bash
npm run create-admin -- admin@example.com 'Use-A-Strong-Password-At-Least-12-Chars' 'Project Admin'
```

Use a strong, unique password and avoid putting real production credentials in shell history.

New public registrations should not automatically be assumed to have administrator privileges.

### 5. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file:

```bash
cp .env.example .env
```

Configure the API base URL:

```env
REACT_APP_API_BASE=http://localhost:5000
```

Start the frontend:

```bash
npm start
```

The development frontend normally runs at:

```text
http://localhost:3000
```

Ensure the frontend origin matches the backend `FRONTEND_URL` configuration.

To generate an optimized production build:

```bash
npm run build
```

## Cloud Deployment

DocGuard is configured for deployment using Vercel, Render, and TiDB Cloud.

### 1. Database Deployment – TiDB Cloud

The application uses TiDB Cloud as its cloud-hosted MySQL-compatible database.

Deployment steps:

1. Create a TiDB Cloud database instance.
2. Configure the database and create the `docguard` database if required.
3. Import the existing DocGuard database backup or schema.
4. Obtain the database connection details.
5. Configure the backend database environment variables in Render.

Database environment variables:

| Variable | Description |
|---|---|
| `DB_HOST` | TiDB Cloud hostname |
| `DB_PORT` | TiDB connection port, normally `4000` |
| `DB_USER` | TiDB database username |
| `DB_PASS` | TiDB database password |
| `DB_NAME` | `docguard` |
| `DB_SSL` | `true` |
| `DB_CONNECTION_LIMIT` | Connection pool limit |

The backend uses `mysql2/promise` for asynchronous database operations and connection pooling.

SSL/TLS should be configured according to the connection requirements and certificate instructions provided by TiDB Cloud.

### 2. Backend Deployment – Render

The backend is deployed on Render.

Deployment configuration:

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Runtime | Node.js |

Configure the required production environment variables in:

**Render Dashboard → Backend Service → Environment**

Example production configuration:

```env
NODE_ENV=production
TRUST_PROXY=true

FRONTEND_URL=https://your-frontend-domain.vercel.app

JWT_SECRET=your_secure_production_secret
JWT_EXPIRES_IN=1h

DB_HOST=your_tidb_hostname
DB_PORT=4000
DB_USER=your_tidb_username
DB_PASS=your_tidb_password
DB_NAME=docguard
DB_SSL=true
DB_CONNECTION_LIMIT=10

MAX_UPLOAD_BYTES=20971520
OTP_DEBUG=false
```

Replace the example values with the actual production configuration.

Render provides the application port through the `PORT` environment variable. The backend should listen on `process.env.PORT`.

After deployment, verify that the backend starts successfully and that the database connection works.

### 3. Frontend Deployment – Vercel

The frontend is deployed using Vercel.

Deployment configuration:

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Create React App |
| Build Command | `npm run build` |
| Output Directory | `build` |
| Install Command | `npm install` |

Configure the frontend environment variable:

```env
REACT_APP_API_BASE=https://your-render-backend-url.onrender.com
```

Add this variable under:

**Vercel Dashboard → Project → Settings → Environment Variables**

Select the appropriate deployment environments and save.

After adding or modifying environment variables, redeploy the frontend for the changes to take effect.

### 4. Production Communication

The production application follows this architecture:

```text
              User / Browser
                    |
                    v
             Vercel Frontend
              (React App)
                    |
                    | HTTPS API Requests
                    v
             Render Backend
             (Node.js/Express)
                    |
                    | MySQL Connection
                    | SSL/TLS
                    v
               TiDB Cloud
               (Database)
```

The frontend communicates with the backend through the configured API base URL. The backend handles authentication, document operations, access restrictions, and database interactions.

## API Route Overview

The backend mounts the following route groups at the root API origin:

| Route Prefix | Purpose |
|---|---|
| `/auth` | Registration, login, profile, and administrator user management |
| `/files` | Document and file operations |
| `/access` | Access rules and access requests |
| `/logs` | Audit log endpoints |
| `/admin` | Administrator dashboard, storage, evaluation, and metrics |
| `/security` | Security-related operations |
| `/feedback` | Feedback and administrator replies |

Most protected routes require a bearer token in the `Authorization` header.

Administrator endpoints additionally require the authenticated user's role to be `admin`.

## Evaluation and Dashboard Analytics

The application includes evaluation and analytics APIs for monitoring different security-related metrics.

Important endpoints include:

- `GET /admin/evaluations` – Retrieve evaluation records.
- `GET /admin/evaluations/stats/summary?days=7` – Retrieve metric summaries for a selected date range.
- `GET /admin/evaluations/stats/timeseries/:metric?days=7` – Retrieve daily metric averages and counts.
- `GET /admin/metrics/:metric_key/drilldown` – Retrieve recent records for a metric.
- `GET /admin/metrics/encryption` – Encryption metrics.
- `GET /admin/metrics/geofencing` – Geofencing metrics.
- `GET /admin/metrics/watermarking` – Watermarking metrics.
- `GET /admin/metrics/signature` – Digital signature metrics.
- `GET /admin/metrics/health` – Health-related metrics.
- `POST /admin/evaluations/client` – Record client-side evaluation metrics.

These endpoints are protected by authentication and administrator authorization.

Evaluation charts require records in the `evaluation_results` database table. Meaningful trends will only appear after evaluation records have been generated.

## Evaluation Scripts

The backend includes evaluation scripts under:

```text
backend/scripts/
```

These cover areas such as:

- Encryption performance
- Digital signature verification
- Watermark robustness
- Access control
- Anomaly detection
- Evaluation report generation

Additional supporting test scripts and sample files are available under:

```text
backend/scripts/test_samples/
```

Review scripts before running them, especially in production, because some may process local files, generate reports, or require external services.

## File Storage

The application supports local file storage and optional Azure Blob Storage integration.

### Local Storage

Local uploaded documents are stored under:

```text
backend/uploads/
```

The upload directory is ignored by Git to prevent user documents from being committed.

### Azure Blob Storage

Azure Blob Storage can be configured using:

```env
AZURE_STORAGE_CONNECTION_STRING=your_connection_string
AZURE_CONTAINER_NAME=docguard-files
```

Configure valid Azure credentials and permissions before enabling cloud storage.

**Production note:** Local filesystems on hosting platforms may be ephemeral. For durable document storage, configure persistent storage or a suitable cloud storage service.

## Security Considerations

- Never commit `.env` files or production credentials.
- Use strong and unique JWT secrets.
- Store database credentials securely in hosting environment variables.
- Use HTTPS for production communication.
- Configure CORS to allow only trusted frontend origins.
- Use a dedicated database account with appropriate permissions.
- Apply suitable document access permissions.
- Configure upload size and file extension restrictions.
- Enable SSL/TLS for cloud database connections.
- Configure `TRUST_PROXY` only for trusted hosting proxies.
- Keep OTP debugging disabled in production.
- Configure real SMTP credentials for reliable production email delivery.
- Back up the database and document storage regularly.
- Review generated evaluation reports before publishing them.

## Troubleshooting

### Backend fails to start

Check the Render deployment logs and verify:

- Dependencies are installed.
- The start command is correct.
- Required environment variables are configured.
- The server listens on the provided `PORT`.

### Database connection fails

Verify:

- TiDB hostname and port.
- Database username and password.
- Database name.
- SSL/TLS configuration.
- Database network and access settings.

### Frontend cannot communicate with backend

Verify:

- `REACT_APP_API_BASE` contains the correct Render backend URL.
- The Render backend is running.
- The backend CORS configuration includes the Vercel frontend origin.
- The frontend has been redeployed after environment variable changes.

### Admin dashboard returns 403

Ensure the logged-in account has administrator privileges.

### Evaluation charts are empty

Verify that the `evaluation_results` table contains records for the selected date range and metric.

### Document uploads are unavailable

Check upload size restrictions, backend logs, storage configuration, and hosting filesystem persistence.

## GitHub Repository

Repository:

https://github.com/siddheshmhatre174-sys/DocGuard

## Author

**Siddhesh Mhatre**

GitHub: https://github.com/siddheshmhatre174-sys

## License

No license file is currently included. Add an appropriate license before allowing external redistribution or contributions.

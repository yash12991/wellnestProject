# Local setup

## Requirements

Use a Node.js version supported by the installed Vite release and a MongoDB instance. Install dependencies with `npm ci` in each application directory.

## Backend

Copy `backend/.env.example` to `backend/.env`. Set:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB` | Database name |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `SESSION_SECRET` | Separate random secrets |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth credentials, required at startup |
| `GOOGLE_CALLBACK_URL` | Registered callback, normally `http://localhost:5000/v1/api/oauth/google/callback` |
| `FRONTEND_URL` | Frontend origin, normally `http://localhost:5173` |
| `PORT` | API port |
| `GEMINI_API_KEY` | AI features |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email delivery configuration |
| `STRIPE_SECRET_KEY` | Server side payment configuration |

Use the actual OAuth callback route exposed by the deployment. The example callback should match the URI registered in Google Cloud. Keep secrets in the environment and never commit them.

Run `npm run dev` from `backend/`. Check `/health` for database status.

## Frontend

Copy `frontend/.env.example` to `frontend/.env`. Set `VITE_API_URL` and `VITE_BACKEND_URL` to the local API origin, for example `http://localhost:5000`. Set any other public client configuration required by your deployment. Values prefixed with `VITE_` are included in the client bundle.

Run `npm run dev` from `frontend/`.

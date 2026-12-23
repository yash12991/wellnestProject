# API overview

The Express API is served from the backend origin. Routes below are relative to that origin.

| Route | Purpose |
| --- | --- |
| `GET /health` | Service and database health |
| `GET /api/health` | Lightweight health summary |
| `POST /v1/api/auth/register` | Register an account |
| `POST /v1/api/auth/verify-otp` | Verify an email code |
| `POST /v1/api/auth/login` | Sign in |
| `POST /v1/api/auth/refresh-token` | Refresh access |
| `GET /v1/api/oauth/google` | Start Google sign in |
| `/v1/api/mealplan` | Meal plan routes |
| `/v1/api/chat` | Chat routes |
| `/v1/api/message` | Messaging routes |
| `/v1/api/ecommerce` | Commerce routes |

Protected routes use a bearer access token. See the files in `backend/src/routes/` for request fields, methods, and authorization requirements.

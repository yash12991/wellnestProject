# WellNest

WellNest is a wellness application for personalized meal planning, nutrition tracking, AI chat, and shopping. The frontend is built with React and Vite; the API uses Express and MongoDB.

[Live application](https://wellnest-project.vercel.app) · [Local setup](docs/setup.md) · [Deployment](docs/deployment.md) · [API overview](docs/api.md)

## Features

- Account registration, email verification, and Google sign in
- Nutrition onboarding and personalized meal plans
- Meal logging, progress reports, and PDF exports
- AI assisted meal suggestions and chat
- Product browsing, cart, and checkout

## Quick start

Install Node.js and npm and have a MongoDB database available. From the repository root:

```sh
cd backend
npm ci
cp .env.example .env
# Fill in the values described in docs/setup.md
npm run dev
```

In a second terminal:

```sh
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal. The API defaults to port 5001 when PORT is unset; the example sets it to 5000. Set the frontend API URL to match.

## Repository layout

- `frontend/`: React pages, components, and client configuration
- `backend/`: API routes, controllers, models, and services
- `docs/`: setup, deployment, and API reference

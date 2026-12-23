# Deployment

## API

Deploy the `backend/` directory as a Node web service. The included `render.yaml` specifies `npm install` and `node index.js`. Configure the environment variables listed in [Local setup](setup.md) in the hosting dashboard. Set `NODE_ENV=production` and use the host supplied port.

For Vercel, deploy the backend directory using its included configuration and serverless entry point. Confirm the deployed runtime supports the APIs used by the server.

## Web app

Deploy `frontend/` to Vercel with `npm run build` and output directory `dist`. Its configuration rewrites client routes to the app entry point. Set the public API URL variables to the deployed API origin before building.

## After deployment

- Register the production OAuth callback with Google and update the backend environment.
- Ensure the frontend origin is allowed by the API CORS configuration.
- Confirm `/health` reports a connected database and check login and email delivery.
- Configure CloudPulse with `CLOUDPULSE_URI` or `CLOUDPULSE_URL` and `CLOUDPULSE_API_KEY` if monitoring is enabled.

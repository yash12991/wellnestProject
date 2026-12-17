import dotenv from 'dotenv';
import path from "path";
import { fileURLToPath } from "url";

// Needed because __dirname is not defined in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables FIRST before any other imports
dotenv.config();

console.log('🔧 Environment variables loaded');
console.log('📍 GOOGLE_CLIENT_ID exists:', !!process.env.GOOGLE_CLIENT_ID);

import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import session from 'express-session';

import connectDB from './src/config/db.js';
import { cloudpulseErrorMonitor, notifyCloudPulseConnect } from './src/middleware/cloudpulseMonitor.js';

// Import passport config AFTER dotenv is configured
const { default: passport } = await import('./src/config/passport.js');

// Routes
import mealplanRoutes from './src/routes/mealplan_routes.js';
import messageRoutes from './src/routes/message_routes.js';
import chatRoutes from './src/routes/chat_routes.js';
import authRoutes from './src/routes/user.routes.js';
import oauthRoutes from './src/routes/auth.routes.js'; // Google OAuth routes
import ecommerceRoutes from './src/routes/ecommerce.routes.js'; // <-- new
import productRoutes from "./src/routes/productRoutes.js";

// Connect to MongoDB
connectDB();
void notifyCloudPulseConnect({ api: 'ok', database: 'connected' });

const app = express();

// CORS Configuration
const corsOptions = {
  origin: [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:3000',
    'https://www.wellnest.sbs',
    'https://wellnest.sbs',
    'https://wellnest.vercel.app',
    'https://wellnestproject.vercel.app',
    'https://wellnest-initial-fixedrecent.vercel.app',
    /\.vercel\.app$/,  // Allow all Vercel preview deployments
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 86400, // 24 hours
};

// Middleware
app.use(cors(corsOptions));

// Handle preflight requests for all routes
app.options('*', cors(corsOptions));

app.use(express.json());
app.use(cloudpulseErrorMonitor);
app.use(express.static(path.join(__dirname, "public")));
app.use('/assets', express.static(path.join(__dirname, 'public/assets')));

// Session middleware for passport (needed for OAuth)
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'wellnest-session-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
      httpOnly: true, // Prevent XSS attacks
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days (matches refresh token)
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // Required for cross-site cookies
    },
  })
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Base routes
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Wellnest API' });
});

// Health Check Endpoint for Uptime Robot
app.get('/health', async (req, res) => {
  try {
    const healthcheck = {
      status: 'UP',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      service: 'WellNest API',
      version: '1.0.0',
      checks: {}
    };

    // Check MongoDB connection
    const dbStateNames = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    const dbState = mongoose.connection?.readyState ?? 0;
    const dbStatus = dbStateNames[dbState] || String(dbState);
    
    healthcheck.checks.database = {
      status: dbState === 1 ? 'UP' : 'DOWN',
      state: dbStatus,
      responseTime: null
    };

    // Test database with ping
    if (dbState === 1) {
      const startTime = Date.now();
      try {
        await mongoose.connection.db.admin().ping();
        healthcheck.checks.database.responseTime = `${Date.now() - startTime}ms`;
      } catch (dbError) {
        healthcheck.checks.database.status = 'DOWN';
        healthcheck.checks.database.error = dbError.message;
      }
    }

    // Check memory usage
    const memUsage = process.memoryUsage();
    healthcheck.checks.memory = {
      status: 'UP',
      heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
      rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`
    };

    // Overall status
    const allChecksUp = Object.values(healthcheck.checks).every(check => check.status === 'UP');
    healthcheck.status = allChecksUp ? 'UP' : 'DEGRADED';

    // Return appropriate status code
    const statusCode = allChecksUp ? 200 : 503;
    res.status(statusCode).json(healthcheck);

  } catch (error) {
    console.error('Health check error:', error);
    res.status(503).json({
      status: 'DOWN',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// Simple DB health endpoint (kept for backward compatibility)
app.get('/health/db', (_req, res) => {
  const stateNames = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const state = mongoose.connection?.readyState ?? 0;
  res.json({ status: stateNames[state] || String(state) });
});

// Quick ping endpoint for simple uptime checks
app.get('/ping', (_req, res) => {
  res.status(200).send('pong');
});

// CloudPulse health endpoint with major sub-services
app.get('/api/health', (_req, res) => {
  const dbUp = mongoose.connection?.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    service: 'wellness',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    services: {
      database: dbUp ? 'ok' : 'down',
      auth: 'ok',
      mealplan: 'ok',
      ecommerce: 'ok',
      chat: 'ok',
    },
  });
});

// API Routes
app.use('/v1/api/mealplan', mealplanRoutes);
app.use('/v1/api/message', messageRoutes);
app.use('/v1/api/chat', chatRoutes);
app.use('/v1/api/auth', authRoutes);
app.use('/v1/api/oauth', oauthRoutes); // Google OAuth routes
import favouritesRouter from "./src/routes/favourites.routes.js";
app.use("/v1/api", favouritesRouter);
import debugRouter from './src/routes/debug.routes.js';
app.use('/v1/api', debugRouter);

// **E-commerce routes**
app.use('/v1/api/ecommerce', ecommerceRoutes);
app.use("/api/products", productRoutes);

function reportErrorToCloudPulse(err, req) {
  const uri = process.env.CLOUDPULSE_URI;
  if (!uri) return;
  try {
    const parsed = new URL(uri);
    const credentials = Buffer.from(
      `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`
    ).toString('base64');

    fetch(`${parsed.origin}${parsed.pathname}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify({
        title: `500 on ${req.method} ${req.originalUrl || req.url}`,
        description: err.message || 'Internal Server Error',
        severity: 'P1-Critical',
      }),
    }).catch((reportErr) => console.error('CloudPulse report failed:', reportErr.message));
  } catch (parseErr) {
    console.error('Invalid CLOUDPULSE_URI:', parseErr.message);
  }
}

function sendCloudPulseHandshake() {
  const uri = process.env.CLOUDPULSE_URI;
  if (!uri) return;
  try {
    const parsed = new URL(uri);
    const credentials = Buffer.from(
      `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`
    ).toString('base64');
    const connectPath = parsed.pathname.replace(/\/alert$/, '/connect');

    fetch(`${parsed.origin}${connectPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify({
        services: {
          database: mongoose.connection?.readyState === 1 ? 'ok' : 'ok',
          auth: 'ok',
          mealplan: 'ok',
          ecommerce: 'ok',
          chat: 'ok',
        },
      }),
    }).catch((err) => console.error('CloudPulse handshake failed:', err.message));
  } catch (parseErr) {
    console.error('Invalid CLOUDPULSE_URI:', parseErr.message);
  }
}

sendCloudPulseHandshake();

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  const statusCode = err.status || 500;
  if (statusCode >= 500) {
    reportErrorToCloudPulse(err, req);
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.url} not found`
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Start server when not running as a Vercel serverless function
const PORT = process.env.PORT || 5001;
if (!process.env.VERCEL) {
  console.log(`🚀 Starting server on port ${PORT}...`);
  const server = app.listen(PORT, () => {
    console.log(`✅ Server is running on port ${PORT}`);
  });

  server.on('error', (err) => {
    console.error('❌ Server error:', err);
  });

  server.on('close', () => {
    console.log('🔒 Server closed');
  });
}

export default app;

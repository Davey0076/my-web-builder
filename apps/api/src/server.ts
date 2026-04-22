import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import { fail } from './types/api';

// ---------------------------------------------------------------------------
// Startup Guards — fail fast rather than silently misbehave in production
// ---------------------------------------------------------------------------
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3001;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

// CORS — only allow explicitly whitelisted origins.
// Set CORS_ORIGINS="http://localhost:3000,https://yourapp.com" in your .env
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',');
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no Origin header) and whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin '${origin}' is not allowed by CORS policy.`));
      }
    },
    credentials: true,
  })
);

// Parse incoming JSON payloads — must be before routes
app.use(express.json());

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.use('/api/auth', authRoutes);

// Health Check — useful as a CI readiness probe and Playwright pre-flight
app.get('/health', (_req, res) => {
  res.status(200).json({ success: true, data: { status: 'Engine API is running optimally' }, error: null });
});

// ---------------------------------------------------------------------------
// Global Error Handler
// MUST be the last middleware registered. The 4-argument signature is how
// Express identifies error-handling middleware. This ensures all unhandled
// errors return JSON — never HTML — so Playwright's response.json() never throws.
// ---------------------------------------------------------------------------
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Unhandled Error]', err.stack);
  res.status(500).json(fail('INTERNAL_SERVER_ERROR', 'An unexpected error occurred.'));
});

app.listen(PORT, () => {
  console.log(`✅  API Service listening on port ${PORT}`);
});
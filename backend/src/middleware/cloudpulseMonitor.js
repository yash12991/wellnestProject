import crypto from 'node:crypto';

const DEFAULT_TRACKED_CODES = new Set([400, 401, 402, 403, 404]);
const COOLDOWN_MS = 30 * 1000;
const recentAlerts = new Map();

function buildSignedHeaders(apiKey, bodyObj) {
  const timestamp = String(Date.now());
  const payload = `${timestamp}.${JSON.stringify(bodyObj)}`;
  const signature = `sha256=${crypto.createHmac('sha256', apiKey).update(payload).digest('hex')}`;
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'x-cloudpulse-timestamp': timestamp,
    'x-cloudpulse-signature': signature,
  };
}

function getSeverityForStatus(statusCode) {
  if (statusCode >= 500) return 'P1-Critical';
  if (statusCode === 401 || statusCode === 402 || statusCode === 403) return 'P2-High';
  return 'P2-High';
}

export async function sendCloudPulseAlert({ title, description, severity = 'P2-High' }) {
  const baseUrl = (process.env.CLOUDPULSE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.CLOUDPULSE_API_KEY || '';
  if (!baseUrl || !apiKey) return;

  const body = { title, description, severity };
  try {
    await fetch(`${baseUrl}/api/webhooks/alert`, {
      method: 'POST',
      headers: buildSignedHeaders(apiKey, body),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.error('[CloudPulse] Failed to send alert:', err.message);
  }
}

export async function notifyCloudPulseConnect(services = { api: 'ok' }) {
  const baseUrl = (process.env.CLOUDPULSE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.CLOUDPULSE_API_KEY || '';
  if (!baseUrl || !apiKey) return;

  const body = { services };
  try {
    await fetch(`${baseUrl}/api/webhooks/connect`, {
      method: 'POST',
      headers: buildSignedHeaders(apiKey, body),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.error('[CloudPulse] Startup handshake failed:', err.message);
  }
}

/**
 * Express middleware that reports 400/401/402/403/404 and 5xx responses to CloudPulse.
 */
export function cloudpulseErrorMonitor(req, res, next) {
  res.on('finish', () => {
    const code = res.statusCode;
    if (!DEFAULT_TRACKED_CODES.has(code) && code < 500) return;

    const routePath = req.originalUrl?.split('?')[0] || req.path || '/';
    const dedupeKey = `${req.method}:${routePath}:${code}`;
    const now = Date.now();
    const lastSent = recentAlerts.get(dedupeKey) || 0;
    if (now - lastSent < COOLDOWN_MS) return;

    recentAlerts.set(dedupeKey, now);
    if (recentAlerts.size > 500) {
      for (const [k, ts] of recentAlerts.entries()) {
        if (now - ts > COOLDOWN_MS) recentAlerts.delete(k);
      }
    }

    const severity = getSeverityForStatus(code);
    void sendCloudPulseAlert({
      title: `[HTTP ${code}] ${req.method} ${routePath}`,
      description: `WellNest returned HTTP ${code} on ${req.method} ${req.originalUrl || routePath}.`,
      severity,
    });
  });

  next();
}

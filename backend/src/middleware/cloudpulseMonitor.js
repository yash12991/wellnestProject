import crypto from 'node:crypto';

const DEFAULT_TRACKED_CODES = new Set([400, 401, 402, 403, 404]);
const COOLDOWN_MS = 30 * 1000;
const recentAlerts = new Map();

function resolveCloudPulseTarget(bodyObj) {
  const uri = process.env.CLOUDPULSE_URI;
  if (uri) {
    try {
      const parsed = new URL(uri);
      const credentials = Buffer.from(
        `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}`
      ).toString('base64');
      return {
        alertUrl: `${parsed.origin}${parsed.pathname}`,
        connectUrl: `${parsed.origin}${parsed.pathname.replace(/\/alert$/, '/connect')}`,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${credentials}`,
        },
      };
    } catch (err) {
      console.error('[CloudPulse] Invalid CLOUDPULSE_URI:', err.message);
      return null;
    }
  }

  const baseUrl = (process.env.CLOUDPULSE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.CLOUDPULSE_API_KEY || '';
  if (!baseUrl || !apiKey) return null;

  const timestamp = String(Date.now());
  const payload = `${timestamp}.${JSON.stringify(bodyObj)}`;
  const signature = `sha256=${crypto.createHmac('sha256', apiKey).update(payload).digest('hex')}`;
  return {
    alertUrl: `${baseUrl}/api/webhooks/alert`,
    connectUrl: `${baseUrl}/api/webhooks/connect`,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'x-cloudpulse-timestamp': timestamp,
      'x-cloudpulse-signature': signature,
    },
  };
}

function getSeverityForStatus(statusCode) {
  if (statusCode >= 500) return 'P1-Critical';
  return 'P2-High';
}

function detectSubService(routePath) {
  const lower = String(routePath || '').toLowerCase();
  if (lower.includes('/mealplan')) return 'mealplan';
  if (lower.includes('/auth') || lower.includes('/oauth')) return 'auth';
  if (lower.includes('/ecommerce') || lower.includes('/products')) return 'ecommerce';
  if (lower.includes('/chat') || lower.includes('/message')) return 'chat';
  if (lower.includes('/database')) return 'database';
  return undefined;
}

export async function sendCloudPulseAlert({ title, description, severity = 'P2-High', subService }) {
  const body = { title, description, severity, ...(subService ? { subService } : {}) };
  const target = resolveCloudPulseTarget(body);
  if (!target) return;

  try {
    await fetch(target.alertUrl, {
      method: 'POST',
      headers: target.headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(2500),
    });
  } catch (err) {
    console.error('[CloudPulse] Failed to send alert:', err.message);
  }
}

export async function notifyCloudPulseConnect(services = { api: 'ok' }) {
  const body = { services };
  const target = resolveCloudPulseTarget(body);
  if (!target) return;

  try {
    await fetch(target.connectUrl, {
      method: 'POST',
      headers: target.headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(2500),
    });
  } catch (err) {
    console.error('[CloudPulse] Startup handshake failed:', err.message);
  }
}

/**
 * Express middleware that reports 400/401/402/403/404 and 5xx responses to CloudPulse.
 * Awaits the webhook before finishing res.end so Vercel Serverless does not freeze early.
 */
export function cloudpulseErrorMonitor(req, res, next) {
  const origEnd = res.end.bind(res);
  let reported = false;

  res.end = function wrappedEnd(...args) {
    const code = res.statusCode;
    const shouldReport = !reported && (DEFAULT_TRACKED_CODES.has(code) || code >= 500);
    if (!shouldReport) {
      return origEnd(...args);
    }

    reported = true;
    const routePath = req.originalUrl?.split('?')[0] || req.path || '/';
    const dedupeKey = `${req.method}:${routePath}:${code}`;
    const now = Date.now();
    const lastSent = recentAlerts.get(dedupeKey) || 0;

    if (now - lastSent < COOLDOWN_MS) {
      return origEnd(...args);
    }

    recentAlerts.set(dedupeKey, now);
    if (recentAlerts.size > 500) {
      for (const [k, ts] of recentAlerts.entries()) {
        if (now - ts > COOLDOWN_MS) recentAlerts.delete(k);
      }
    }

    const severity = getSeverityForStatus(code);
    const subService = detectSubService(routePath);
    sendCloudPulseAlert({
      title: `${code} on ${req.method} ${routePath}`,
      description: `WellNest returned HTTP ${code} on ${req.method} ${req.originalUrl || routePath}.`,
      severity,
      subService,
    }).finally(() => {
      origEnd(...args);
    });

    return res;
  };

  next();
}

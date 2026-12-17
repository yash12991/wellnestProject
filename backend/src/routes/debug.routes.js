import express from 'express';
import { sendTestMail } from '../config/email.js';

const router = express.Router();

// Temporary debug endpoint to trigger the test mail and return result.
// POST /v1/api/_debug/send-test-mail
router.post('/_debug/send-test-mail', async (req, res) => {
  try {
    const result = await sendTestMail();
    if (result) return res.json({ ok: true, message: 'Test mail sent (check logs or recipient inbox)' });
    return res.status(500).json({ ok: false, message: 'sendTestMail returned false — check server logs for error details' });
  } catch (err) {
    console.error('[debug] send-test-mail error:', err);
    return res.status(500).json({ ok: false, error: err && err.message ? err.message : String(err) });
  }
});

// Simulate specific HTTP error status codes (400, 401, 402, 403, 404, 500, 503) to test CloudPulse alerts.
// GET/POST /v1/api/_debug/simulate/:code
router.all('/_debug/simulate/:code', (req, res) => {
  const allowed = new Set([400, 401, 402, 403, 404, 500, 502, 503]);
  const code = Number(req.params.code);
  if (!allowed.has(code)) {
    return res.status(400).json({
      ok: false,
      message: `Unsupported status code "${req.params.code}". Use one of: 400, 401, 402, 403, 404, 500, 502, 503.`,
    });
  }

  return res.status(code).json({
    ok: false,
    simulated: true,
    statusCode: code,
    message: req.query.msg || `Simulated HTTP ${code} failure from WellNest`,
  });
});

// Simulate a failure for a specific sub-service (mealplan, auth, ecommerce, chat, database)
// GET/POST /v1/api/_debug/simulate-service/:service/:code
router.all('/_debug/simulate-service/:service/:code', (req, res) => {
  const allowedServices = new Set(['mealplan', 'auth', 'ecommerce', 'chat', 'database']);
  const allowedCodes = new Set([400, 401, 402, 403, 404, 500, 502, 503]);
  const service = String(req.params.service || '').toLowerCase();
  const code = Number(req.params.code);

  if (!allowedServices.has(service)) {
    return res.status(400).json({ ok: false, message: `Unsupported service "${service}".` });
  }
  if (!allowedCodes.has(code)) {
    return res.status(400).json({ ok: false, message: `Unsupported status code "${req.params.code}".` });
  }

  return res.status(code).json({
    ok: false,
    simulated: true,
    service,
    statusCode: code,
    message: `Simulated ${service} failure (HTTP ${code}) from WellNest`,
  });
});

export default router;

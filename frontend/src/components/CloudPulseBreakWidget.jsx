import React, { useEffect, useState } from 'react';
import { API_URL } from '../utils/api';

const ALLOWED_EMAIL = 'yash129912@gmail.com';
const SERVICES = ['mealplan', 'auth', 'ecommerce', 'chat', 'database'];
const STATUS_CODES = [
  { code: 500, label: '500 — Server Crash (Outage)' },
  { code: 503, label: '503 — Service Unavailable (Outage)' },
  { code: 400, label: '400 — Bad Request (Degraded)' },
  { code: 401, label: '401 — Unauthorized (Degraded)' },
  { code: 402, label: '402 — Payment Required (Degraded)' },
  { code: 404, label: '404 — Not Found (Degraded)' },
];

function getSignedInEmail() {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return String(parsed?.email || '').trim().toLowerCase();
  } catch {
    return '';
  }
}

export default function CloudPulseBreakWidget({ pathname }) {
  const [email, setEmail] = useState(getSignedInEmail);
  const [open, setOpen] = useState(false);
  const [service, setService] = useState('mealplan');
  const [code, setCode] = useState(500);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');

  useEffect(() => {
    setEmail(getSignedInEmail());
  }, [pathname]);

  useEffect(() => {
    const onStorage = () => setEmail(getSignedInEmail());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (email !== ALLOWED_EMAIL) return null;

  const handleBreak = async () => {
    setLoading(true);
    setResult('');
    try {
      const res = await fetch(`${API_URL}/v1/api/_debug/simulate-service/${service}/${code}`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      setResult(`Triggered HTTP ${res.status} on ${service}: ${data.message || 'Sent to CloudPulse'}`);
    } catch (err) {
      setResult(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 9999, fontFamily: 'sans-serif' }}>
      {open && (
        <div
          style={{
            marginBottom: 10,
            width: 300,
            padding: 14,
            borderRadius: 12,
            background: '#0f172a',
            color: '#f8fafc',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 13 }}>CloudPulse Fault Injector</strong>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 16 }}
            >
              ×
            </button>
          </div>

          <label style={{ display: 'block', fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>What to break</label>
          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 8px',
              borderRadius: 6,
              background: '#1e293b',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.12)',
              marginBottom: 10,
              fontSize: 12,
            }}
          >
            {SERVICES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <label style={{ display: 'block', fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>Status code</label>
          <select
            value={code}
            onChange={(e) => setCode(Number(e.target.value))}
            style={{
              width: '100%',
              padding: '7px 8px',
              borderRadius: 6,
              background: '#1e293b',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.12)',
              marginBottom: 12,
              fontSize: 12,
            }}
          >
            {STATUS_CODES.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={handleBreak}
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: 7,
              border: 'none',
              background: '#ef4444',
              color: '#fff',
              fontWeight: 600,
              fontSize: 12,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? 'Breaking...' : `Break ${service} (${code})`}
          </button>

          {result && (
            <p style={{ marginTop: 8, marginBottom: 0, fontSize: 11, color: '#cbd5e1', lineHeight: 1.4 }}>
              {result}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="CloudPulse Fault Injector (yash129912@gmail.com only)"
        style={{
          padding: '7px 12px',
          borderRadius: 999,
          border: '1px solid rgba(255,255,255,0.18)',
          background: '#0f172a',
          color: '#f8fafc',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
        }}
      >
        ⚡ Break Test
      </button>
    </div>
  );
}

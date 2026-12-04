// functions/api/send-otp.js
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

const PURPOSE_LABEL = {
  signup: 'Verifikasi Pendaftaran',
  signin: 'Verifikasi Masuk',
  signinrecovery: 'Pemulihan Akun',
  reset: 'Reset Password/PIN',
  settings: 'Konfirmasi Pengaturan'
};

export async function onRequestOptions() {
  return new Response('', { status: 204, headers: HEADERS });
}

export async function onRequestPost({ request, env }) {
  let email, code, purpose;
  try {
    ({ email, code, purpose } = await request.json());
  } catch {
    return new Response(JSON.stringify({ ok: false, msg: 'Body JSON tidak valid' }),
      { status: 400, headers: HEADERS });
  }

  email = String(email || '').trim().toLowerCase();
  code  = String(code || '').trim();

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return new Response(JSON.stringify({ ok: false, msg: 'Email tidak valid' }), { status: 400, headers: HEADERS });
  if (!/^\d{6}$/.test(code))
    return new Response(JSON.stringify({ ok: false, msg: 'Kode OTP harus 6 digit' }), { status: 400, headers: HEADERS });

  const apiKey    = env.BREVO_API_KEY;
  const fromEmail = env.FROM_EMAIL;
  const fromName  = env.FROM_NAME || 'AZGL Authenticator';

  if (!apiKey || !fromEmail)
    return new Response(JSON.stringify({ ok: false, msg: 'BREVO_API_KEY / FROM_EMAIL belum di-set' }),
      { status: 500, headers: HEADERS });

  const label = PURPOSE_LABEL[String(purpose || '').replace(/[-_]/g, '').toLowerCase()] || 'Verifikasi';
  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
      <h2 style="color:#7c5cff">🔐 AZGL Authenticator</h2>
      <p>Kode OTP untuk <b>${label}</b>:</p>
      <div style="font-size:34px;letter-spacing:8px;font-weight:800;color:#00c2ff;margin:16px 0">${code}</div>
      <p style="color:#666;font-size:13px">Kode berlaku 5 menit. Jangan bagikan kode ini ke siapa pun.</p>
    </div>`;

  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { email: fromEmail, name: fromName },
        to: [{ email }],
        subject: `AZGL Authenticator — Kode OTP ${label} (${code})`,
        htmlContent: html
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      return new Response(JSON.stringify({ ok: false, msg: 'Brevo menolak: ' + (j.message || r.status) }),
        { status: 502, headers: HEADERS });
    }
    return new Response(JSON.stringify({ ok: true, id: j.messageId || '' }), { status: 200, headers: HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, msg: 'Gagal hubungi Brevo: ' + e.message }),
      { status: 502, headers: HEADERS });
  }
}
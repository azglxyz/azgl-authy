// functions/api/vault.js
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

const isHash = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);

export async function onRequestOptions() {
  return new Response('', { status: 204, headers: HEADERS });
}

export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); }
  catch { return new Response(JSON.stringify({ ok: false, msg: 'Body JSON tidak valid' }), { status: 400, headers: HEADERS }); }

  const { action, key, payload } = body || {};

  if (!isHash(key))
    return new Response(JSON.stringify({ ok: false, msg: 'Kunci tidak valid' }), { status: 400, headers: HEADERS });

  const KV = env.AZGL_VAULT;
  if (!KV)
    return new Response(JSON.stringify({ ok: false, msg: 'Binding AZGL_VAULT belum diset' }), { status: 500, headers: HEADERS });

  try {
    if (action === 'put') {
      if (typeof payload !== 'string' || payload.length < 50 || payload.length > 2 * 1024 * 1024)
        return new Response(JSON.stringify({ ok: false, msg: 'Payload tidak valid (maks 2MB)' }), { status: 400, headers: HEADERS });

      await KV.put(key, JSON.stringify({ ct: payload, updatedAt: new Date().toISOString() }));
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: HEADERS });
    }

    if (action === 'get') {
      const raw = await KV.get(key);
      if (!raw) return new Response(JSON.stringify({ ok: false, missing: true }), { status: 200, headers: HEADERS });
      const obj = JSON.parse(raw);
      return new Response(JSON.stringify({ ok: true, data: obj.ct, updatedAt: obj.updatedAt || '' }),
        { status: 200, headers: HEADERS });
    }

    if (action === 'delete') {
      await KV.delete(key);
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: HEADERS });
    }

    return new Response(JSON.stringify({ ok: false, msg: 'Action tidak dikenal' }), { status: 400, headers: HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, msg: 'Gagal akses KV: ' + e.message }),
      { status: 502, headers: HEADERS });
  }
}
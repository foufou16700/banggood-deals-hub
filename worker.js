// Banggood Deals Hub - Cloudflare Worker
// المتغيرات: PI_API_KEY (Secret) ، PI_SANDBOX ("true" أو "false")
const PI_API = "https://api.minepi.com/v2";
const PRICE = 0.01; // سعر فتح العروض المميزة (Pi)

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

// عروض مميزة لا تظهر إلا بعد الدفع والتحقق
const PREMIUM_DEALS = [
  { id: "p1", title: "عرض مميز 1 (تجريبي)", desc: "محتوى مثال يظهر بعد فتح العروض المميزة.", category: "مميز", price: "$9.99", old_price: "$29.99", url: "https://example.com/premium-1" },
  { id: "p2", title: "عرض مميز 2 (تجريبي)", desc: "محتوى مثال يظهر بعد فتح العروض المميزة.", category: "مميز", price: "$14.99", old_price: "$44.99", url: "https://example.com/premium-2" },
  { id: "p3", title: "عرض مميز 3 (تجريبي)", desc: "محتوى مثال يظهر بعد فتح العروض المميزة.", category: "مميز", price: "$4.99", old_price: "$12.99", url: "https://example.com/premium-3" }
];

const enc = new TextEncoder();

function toB64u(bytes) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(env, data) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode("banggood-premium:" + env.PI_API_KEY),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return toB64u(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

async function makeToken(env, uid, paymentId) {
  const body = toB64u(enc.encode(JSON.stringify({ u: uid, p: paymentId })));
  return body + "." + (await hmac(env, body));
}

async function readToken(env, token) {
  if (typeof token !== "string") return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || (await hmac(env, body)) !== sig) return null;
  try {
    return JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
  } catch (e) {
    return null;
  }
}

async function pi(env, method, path, body) {
  const res = await fetch(PI_API + path, {
    method,
    headers: { Authorization: `Key ${env.PI_API_KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  return { ok: res.ok, status: res.status, data };
}

const isPremiumPayment = (p) =>
  p && Number(p.amount) === PRICE && p.metadata && p.metadata.product === "premium";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "GET" && path === "/api/config") {
      return json({ sandbox: env.PI_SANDBOX !== "false", price: PRICE });
    }

    if (request.method === "POST" && path.startsWith("/api/")) {
      if (!env.PI_API_KEY) return json({ error: "PI_API_KEY غير مضاف في Cloudflare" }, 500);
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: "bad json" }, 400); }

      if (path === "/api/payments/approve") {
        const id = String(body.paymentId || "");
        if (!id) return json({ error: "paymentId missing" }, 400);
        const info = await pi(env, "GET", `/payments/${encodeURIComponent(id)}`);
        if (!info.ok) return json({ error: "payment lookup failed" }, info.status);
        if (!isPremiumPayment(info.data)) return json({ error: "invalid payment" }, 400);
        const r = await pi(env, "POST", `/payments/${encodeURIComponent(id)}/approve`);
        return json(r.data || {}, r.status);
      }

      if (path === "/api/payments/complete") {
        const id = String(body.paymentId || "");
        const txid = String(body.txid || "");
        if (!id || !txid) return json({ error: "paymentId/txid missing" }, 400);
        const r = await pi(env, "POST", `/payments/${encodeURIComponent(id)}/complete`, { txid });
        if (!r.ok) return json(r.data || { error: "complete failed" }, r.status);
        if (!isPremiumPayment(r.data) || !r.data.user_uid) return json({ error: "invalid payment" }, 400);
        return json({ ok: true, token: await makeToken(env, r.data.user_uid, id) });
      }

      if (path === "/api/premium") {
        const claims = await readToken(env, body.token);
        if (!claims || !body.accessToken) return json({ premium: false }, 401);
        const me = await fetch(`${PI_API}/me`, { headers: { Authorization: `Bearer ${body.accessToken}` } });
        if (!me.ok) return json({ premium: false }, 401);
        const user = await me.json();
        if (user.uid !== claims.u) return json({ premium: false }, 401);
        return json({ premium: true, deals: PREMIUM_DEALS });
      }

      return json({ error: "not found" }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};

const VALIDATION_KEY_FALLBACK = "";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const appEnv = (env.APP_ENV || "testnet").toLowerCase();
    const isTestnet = appEnv === "testnet";

    if (request.method === "GET" && url.pathname === "/validation-key.txt") {
      const key = (
        env.VALIDATION_KEY || (isTestnet ? "" : VALIDATION_KEY_FALLBACK) || ""
      ).trim();

      return new Response(key, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-App-Env": appEnv,
        },
      });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    if (request.method === "POST" && url.pathname === "/api/approve") {
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON" }), {
          status: 400,
          headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
        });
      }

      const paymentId = body?.paymentId;
      if (!paymentId) {
        return new Response(JSON.stringify({ error: "Missing paymentId" }), {
          status: 400,
          headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
        });
      }

      const res = await fetch(
        `https://api.minepi.com/v2/payments/${paymentId}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Key ${env.PI_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );

      return new Response(await res.text(), {
        status: res.status,
        headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
      });
    }

    if (request.method === "POST" && url.pathname === "/api/complete") {
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON" }), {
          status: 400,
          headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
        });
      }

      const { paymentId, txid } = body || {};
      if (!paymentId || !txid) {
        return new Response(
          JSON.stringify({ error: "Missing paymentId or txid" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
          }
        );
      }

      const res = await fetch(
        `https://api.minepi.com/v2/payments/${paymentId}/complete`,
        {
          method: "POST",
          headers: {
            Authorization: `Key ${env.PI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ txid }),
        }
      );

      return new Response(await res.text(), {
        status: res.status,
        headers: { "Content-Type": "application/json", "X-App-Env": appEnv },
      });
    }

    const assetRes = await env.ASSETS.fetch(request);
    const headers = new Headers(assetRes.headers);
    headers.set("X-App-Env", appEnv);

    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers,
    });
  },
};

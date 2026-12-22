const MAINNET_VALIDATION_KEY = "3ba6e8d4396ccf1f059cd7cccf79daf1d6aefd6f95946c847494ee5e0b990d6bf42dfac23442e4ccb8db5cfd385f69d1e9b8a0d69d877257fbccfb5db1339c0";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/validation-key.txt") {
      const key = (env.VALIDATION_KEY || MAINNET_VALIDATION_KEY || "").trim();
      return new Response(key, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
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
          headers: { "Content-Type": "application/json" },
        });
      }

      const paymentId = body?.paymentId;
      if (!paymentId) {
        return new Response(JSON.stringify({ error: "Missing paymentId" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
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
        headers: { "Content-Type": "application/json" },
      });
    }

    if (request.method === "POST" && url.pathname === "/api/complete") {
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { paymentId, txid } = body || {};
      if (!paymentId || !txid) {
        return new Response(
          JSON.stringify({ error: "Missing paymentId or txid" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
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
        headers: { "Content-Type": "application/json" },
      });
    }

    return env.ASSETS.fetch(request);
  },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. إرجاع ملف التحقق validation-key.txt كنص خام
    if (request.method === "GET" && url.pathname === "/validation-key.txt") {
      if (env.ASSETS) {
        const assetRes = await env.ASSETS.fetch(request);
        if (assetRes.status === 200) {
          const text = await assetRes.text();
          return new Response(text.trim(), {
            status: 200,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      }
      const key = (env.VALIDATION_KEY || "").trim();
      if (key) {
        return new Response(key, {
          status: 200,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
      return new Response("validation-key.txt not found", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    // 2. التعامل مع طلبات OPTIONS (CORS)
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    // 3. الموافقة على الدفع (Approve)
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

    // 4. إكمال الدفع (Complete)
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

    // 5. تمرير باقي الطلبات إلى الملفات الثابتة (index.html وغيره)
    return env.ASSETS.fetch(request);
  },
};

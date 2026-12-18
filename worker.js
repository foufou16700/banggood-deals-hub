export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (!env.PI_API_KEY) {
      return Response.json({ error: "Missing PI_API_KEY secret" }, { status: 500, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return Response.json({ status: "Worker ready", hasKey: Boolean(env.PI_API_KEY) }, { headers: corsHeaders });
    }

    const body = await request.json().catch(() => ({}));
    const paymentId = body.paymentId;
    const txid = body.txid;

    if (!paymentId) {
      return Response.json({ error: "paymentId is required" }, { status: 400, headers: corsHeaders });
    }

    let endpoint = "";
    let payload = {};

    if (url.pathname === "/api/pi/approve") {
      endpoint = `https://api.minepi.com/v2/payments/${paymentId}/approve`;
    } else if (url.pathname === "/api/pi/complete") {
      endpoint = `https://api.minepi.com/v2/payments/${paymentId}/complete`;
      payload = { txid };
    } else {
      return Response.json({ error: "Not found" }, { status: 404, headers: corsHeaders });
    }

    const piRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Key ${env.PI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: url.pathname.endsWith("/complete") ? JSON.stringify(payload) : undefined,
    });

    const data = await piRes.text();
    return new Response(data, {
      status: piRes.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  },
};

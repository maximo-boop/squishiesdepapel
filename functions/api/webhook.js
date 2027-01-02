export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  const body = await request.json().catch(() => ({}));
  const id = url.searchParams.get("data.id") ?? body.data?.id;
  console.log("webhook recibido", id);
  if (!/^\d+$/.test(String(id))) return new Response("ok");

  // Se consulta a Mercado Pago: no se confía en el aviso
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
  });
  if (!res.ok) return new Response("error", { status: 500 });
  const pago = await res.json();

  const [producto, emailViejo] = (pago.external_reference ?? "").split("|");
  const email = pago.metadata?.email ?? emailViejo;
  console.log("pago", pago.status, producto, pago.transaction_amount);
  if (pago.status !== "approved" || producto !== "squishies" || pago.transaction_amount < 4900)
    return new Response("ok");

  // Para no mandar dos veces
  if (await env.ENVIADOS.get(String(id))) return new Response("ok");

  // El script de Google manda el mail con los PDF
  const envio = await fetch(env.SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify({ clave: env.SCRIPT_CLAVE, email, extra: true, id: String(id) }),
  });
  const respuesta = await envio.text();
  if (respuesta !== "ok") {
    console.error("script", envio.status, respuesta.slice(0, 300));
    return new Response("error", { status: 500 });
  }

  await env.ENVIADOS.put(String(id), "1");
  return new Response("ok");
}
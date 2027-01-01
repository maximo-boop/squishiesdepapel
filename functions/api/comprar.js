export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const email = form.get("email");
  const precio = Date.now() < Date.parse("2027-01-17T23:59:59-03:00") ? 4900 : 7500;
  const site = env.SITE_URL;
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      items: [
        { title: "Squishies de Verano + 5 bonos (PDF)", quantity: 1, unit_price: precio, currency_id: "ARS" },
      ],
      // "extra" va siempre: así se sigue enviando el PDF para pintar
      external_reference: "squishies",
      metadata: { email },
      notification_url: `${site}/api/webhook`,
      back_urls: { success: `${site}/gracias`, pending: `${site}/gracias`, failure: site },
      auto_return: "approved",
    }),
  });
  if (!res.ok) return new Response("No pudimos iniciar el pago", { status: 502 });
  return Response.redirect((await res.json()).init_point, 303);
}
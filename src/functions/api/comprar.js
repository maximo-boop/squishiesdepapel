export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  const email = form.get("email");
  const extra = form.get("extra") === "si";
  const base = Date.now() < Date.parse("2027-01-10T23:59:59-03:00") ? 4900 : 6500;
  const site = env.SITE_URL;
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      items: [
        { title: "Squishies de Verano (PDF)", quantity: 1, unit_price: base, currency_id: "ARS" },
        ...(extra ? [{ title: "18 para pintar (PDF)", quantity: 1, unit_price: 1500, currency_id: "ARS" }] : []),
      ],
      external_reference: `squishies|${email}|${extra ? "extra" : ""}`,
      notification_url: `${site}/api/webhook`,
      back_urls: { success: `${site}/gracias`, pending: `${site}/gracias`, failure: site },
      auto_return: "approved",
    }),
  });
  if (!res.ok) return new Response("No pudimos iniciar el pago", { status: 502 });
  return Response.redirect((await res.json()).init_point, 303);
}
import nodemailer from "nodemailer";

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

  const [producto, email, extra] = (pago.external_reference ?? "").split("|");
  const minimo = extra === "extra" ? 6400 : 4900;
  console.log("pago", pago.status, producto, extra, pago.transaction_amount);
  if (pago.status !== "approved" || producto !== "squishies" || pago.transaction_amount < minimo)
    return new Response("ok");

  // Para no mandar dos veces
  if (await env.ENVIADOS.get(String(id))) return new Response("ok");

  let texto = `¡Gracias por tu compra!\n\nDescargá tu PDF: ${env.LINK_PRINCIPAL}`;
  if (extra === "extra") texto += `\n\nPara pintar: ${env.LINK_EXTRA}`;

  try {
    const correo = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD },
    });
    await correo.sendMail({
      from: `Squishies <${env.GMAIL_USER}>`,
      to: email,
      subject: "Tus Squishies de Verano",
      text: texto,
    });
    await env.ENVIADOS.put(String(id), "1");
    return new Response("ok");
  } catch (error) {
    console.error(error);
    return new Response("error", { status: 500 });
  }
}
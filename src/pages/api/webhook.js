export const prerender = false;

import { get } from "@vercel/blob";

async function adjunto(archivo) {
  const blob = await get(archivo, { access: "private" });
  if (!blob) throw new Error(`No está en Blob: ${archivo}`);
  const datos = await new Response(blob.stream).arrayBuffer();
  return { filename: archivo, content: Buffer.from(datos).toString("base64") };
}

export async function POST({ request, url }) {
  const body = await request.json().catch(() => ({}));
  const id = url.searchParams.get("data.id") ?? body.data?.id;
  if (!/^\d+$/.test(String(id))) return new Response("ok");

  // Se consulta a Mercado Pago: no se confía en el aviso
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${import.meta.env.MP_ACCESS_TOKEN}` },
  });
  if (!res.ok) return new Response("error", { status: 500 });
  const pago = await res.json();
  
  const [producto, email, extra] = (pago.external_reference ?? "").split("|");
  const minimo = extra === "extra" ? 6400 : 4900;
  if (pago.status !== "approved" || producto !== "squishies" || pago.transaction_amount < minimo)
    return new Response("ok");

  const adjuntos = [await adjunto("squishies-de-verano.pdf")];
  if (extra === "extra")
    adjuntos.push(await adjunto("squishies-para-pintar.pdf"));

  const envio = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${import.meta.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `pago-${id}`,
    },
    body: JSON.stringify({
      from: import.meta.env.MAIL_FROM,
      to: email,
      subject: "Tus Squishies de Verano",
      text: "¡Gracias por tu compra! Te adjuntamos el PDF.",
      attachments: adjuntos,
    }),
  });
  return new Response(envio.ok ? "ok" : "error", { status: envio.ok ? 200 : 500 });
}
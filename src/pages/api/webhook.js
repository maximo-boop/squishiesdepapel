import { get, put, del } from "@vercel/blob";
import nodemailer from "nodemailer";

export const prerender = false;

async function adjunto(archivo) {
  const blob = await get(archivo, { access: "private" });
  if (!blob) throw new Error(`No está en Blob: ${archivo}`);
  const datos = await new Response(blob.stream).arrayBuffer();
  return { filename: archivo, content: Buffer.from(datos) };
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

  // Marca para no mandar dos veces si Mercado Pago repite el aviso
  const marca = `enviados/${id}.txt`;
  try {
    await put(marca, "ok", { access: "private" });
  } catch (error) {
    const existe = await get(marca, { access: "private" });
    if (existe) return new Response("ok");
    console.error(error);
    return new Response("error", { status: 500 });
  }

  try {
    const adjuntos = [await adjunto("squishies-de-verano.pdf")];
    if (extra === "extra")
      adjuntos.push(await adjunto("squishies-para-pintar.pdf"));

    const correo = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: import.meta.env.GMAIL_USER,
        pass: import.meta.env.GMAIL_APP_PASSWORD,
      },
    });

    await correo.sendMail({
      from: `Squishies <${import.meta.env.GMAIL_USER}>`,
      to: email,
      subject: "Tus Squishies de Verano",
      text: "¡Gracias por tu compra! Te adjuntamos el PDF.",
      attachments: adjuntos,
    });
    return new Response("ok");
  } catch (error) {
    console.error(error);
    await del(marca); // permite reintentar
    return new Response("error", { status: 500 });
  }
}
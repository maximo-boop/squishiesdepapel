export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get("payment_id") ?? "";
  if (!/^\d+$/.test(id)) return Response.json({ aprobado: false });

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
  });
  if (!res.ok) return Response.json({ aprobado: false });

  const pago: any = await res.json();
  const aprobado = pago.status === "approved" &&
    [4900, 7500].includes(pago.transaction_amount);

  return Response.json({ aprobado, valor: pago.transaction_amount });
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  const requestOrigin = new URL(request.url).origin;

  if (!origin || origin !== requestOrigin) {
    return Response.json({ error: "Origem não autorizada." }, { status: 403 });
  }

  if (!env.RESEND_API_KEY) {
    return Response.json({ error: "Serviço de e-mail ainda não configurado." }, { status: 503 });
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: "Não foi possível interpretar o formulário." }, { status: 400 });
  }

  // Campo-armadilha antispam: visitantes reais não devem preenchê-lo.
  if (String(data.website || "").trim()) {
    return Response.json({ ok: true });
  }

  const name = String(data.name || "").trim().slice(0, 120);
  const email = String(data.email || "").trim().slice(0, 254);
  const phone = String(data.phone || "").trim().slice(0, 40);
  const project = String(data.project || "").trim().slice(0, 100);
  const message = String(data.message || "").trim().slice(0, 5000);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!name || !validEmail || !project || message.length < 10) {
    return Response.json({ error: "Confira os campos obrigatórios e tente novamente." }, { status: 400 });
  }

  const text = [
    "Nova solicitação recebida pelo site da FNC87.",
    "",
    `Nome: ${name}`,
    `E-mail: ${email}`,
    `WhatsApp: ${phone || "Não informado"}`,
    `Tipo de projeto: ${project}`,
    "",
    "Mensagem:",
    message
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "FNC87 | Estúdio Digital <contato@fnc87.com.br>",
        to: ["fnc87.ed@gmail.com"],
        reply_to: email,
        subject: `Novo contato pelo site — ${name}`,
        text
      })
    });

    if (!response.ok) {
      console.error("Resend API error:", response.status, await response.text());
      return Response.json({ error: "Não foi possível enviar sua mensagem agora. Tente pelo WhatsApp." }, { status: 502 });
    }

    return Response.json({ ok: true, message: "Mensagem enviada com sucesso!" });
  } catch (error) {
    console.error("Contact form error:", error);
    return Response.json({ error: "Falha temporária no envio. Tente novamente em instantes." }, { status: 502 });
  }
}

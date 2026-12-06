export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    // API Endpoint: Save/Remove opted-in client emails for automatic daily updates
    if (url.pathname === "/api/subscribe" && request.method === "POST") {
      try {
        const body = await request.json();
        const email = (body.email || "").trim().toLowerCase();
        if (!email || !email.includes("@")) {
          return new Response(JSON.stringify({ ok: false, error: "Invalid email" }), { status: 400 });
        }
        if (env.SUBSCRIBERS_KV) {
          if (body.subscribed) {
            await env.SUBSCRIBERS_KV.put(email, JSON.stringify({
              email,
              name: body.name || "Member",
              joinedAt: new Date().toISOString()
            }));
          } else {
            await env.SUBSCRIBERS_KV.delete(email);
          }
        }
        return new Response(JSON.stringify({ ok: true }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message }), { status: 500 });
      }
    }

    // One-click unsubscribe link from daily emails
    if (url.pathname === "/api/unsubscribe") {
      const email = (url.searchParams.get("email") || "").trim().toLowerCase();
      if (email && env.SUBSCRIBERS_KV) {
        await env.SUBSCRIBERS_KV.delete(email);
      }
      return new Response("You have been unsubscribed from daily updates on 1519151.xyz.", {
        headers: { "Content-Type": "text/plain" }
      });
    }

    // Prevent duplicate directory redirect loops
    const dupPrefix = /^\/(root-1519151\.xyz|ai\.1519151\.xyz|media\.1519151\.xyz|pdf\.1519151\.xyz|zip\.1519151\.xyz|dev\.1519151\.xyz)(\/.*)?$/;
    const match = url.pathname.match(dupPrefix);
    if (match) {
      const cleanDest = new URL(match[2] || "/", url.origin);
      return Response.redirect(cleanDest.toString(), 302);
    }

    if (
      url.pathname.startsWith("/shared/") ||
      url.pathname === "/ads.txt" ||
      url.pathname === "/robots.txt" ||
      url.pathname === "/sitemap.xml"
    ) {
      return env.ASSETS.fetch(url.toString());
    }

    let folder = "root-1519151.xyz";
    if (host.startsWith("ai.")) {
      folder = "ai.1519151.xyz";
    } else if (host.startsWith("media.")) {
      folder = "media.1519151.xyz";
    } else if (host.startsWith("pdf.")) {
      folder = "pdf.1519151.xyz";
    } else if (host.startsWith("zip.")) {
      folder = "zip.1519151.xyz";
    } else if (host.startsWith("dev.")) {
      folder = "dev.1519151.xyz";
    }

    const cleanPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const targetUrl = new URL(`/${folder}${cleanPath}`, url.origin);
    let response = await env.ASSETS.fetch(targetUrl.toString());

    if (response.status === 404 && !cleanPath.includes(".")) {
      const fallbackUrl = new URL(`/${folder}/index.html`, url.origin);
      response = await env.ASSETS.fetch(fallbackUrl.toString());
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  },

  // Scheduled Daily Cron Trigger: Sends daily tool digest to all opted-in subscribers via Resend API
  async scheduled(event, env, ctx) {
    if (!env.SUBSCRIBERS_KV || !env.RESEND_API_KEY) return;
    const list = await env.SUBSCRIBERS_KV.list();
    for (const key of list.keys) {
      const raw = await env.SUBSCRIBERS_KV.get(key.name);
      if (!raw) continue;
      const sub = JSON.parse(raw);
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: env.SENDER_EMAIL || "The Burdak_Bros <updates@1519151.xyz>",
          to: [sub.email],
          subject: "Daily AI & File Utility Updates — The Burdak_Bros (1519151.xyz)",
          html: `<h2>Hello ${sub.name || "Creator"},</h2>
                 <p>Here is your daily update from <strong>The Burdak_Bros (Made_By_Anil)</strong>:</p>
                 <ul>
                   <li><strong>PDF Pro Studio:</strong> <a href="https://pdf.1519151.xyz">pdf.1519151.xyz</a> (PDF to Excel, JPG, Word, Compress &amp; Page Manager)</li>
                   <li><strong>AI Photo Enhancer:</strong> <a href="https://ai.1519151.xyz">ai.1519151.xyz</a> (3x HD Upscale &amp; Color Studio)</li>
                   <li><strong>Media Studio:</strong> <a href="https://media.1519151.xyz">media.1519151.xyz</a> (Video Compressor, Audio Speed &amp; Frame Grabber)</li>
                   <li><strong>ZIP &amp; Batch Renamer:</strong> <a href="https://zip.1519151.xyz">zip.1519151.xyz</a></li>
                   <li><strong>QR &amp; Dev Tools:</strong> <a href="https://dev.1519151.xyz">dev.1519151.xyz</a></li>
                 </ul>
                 <p style="font-size:12px;color:#64748b;">
                   <a href="https://1519151.xyz/api/unsubscribe?email=${encodeURIComponent(sub.email)}">Unsubscribe</a>
                 </p>`
        })
      });
    }
  }
};

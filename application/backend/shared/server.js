// HTTP server used by every service. handlers: { "/api/<service>/<part>": handler }
const http = require("node:http");

function secure(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Content-Security-Policy", [
        "default-src 'self'", "img-src 'self' data:", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com", "script-src 'self' 'unsafe-inline'", "connect-src 'self'",
        "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"
    ].join("; "));
}

async function readBody(req) {
    let raw = "";
    for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 100000) throw new Error("Body too large");
    }
    return raw;
}

module.exports = function serve(handlers) {
    const server = http.createServer(async (req, res) => {
        secure(res);
        let url;
        try { url = new URL(req.url, "http://localhost"); } catch { res.statusCode = 400; return res.end("Bad request"); }
        res.setHeader("Content-Type", "application/json");
        if (url.pathname.endsWith("/health")) return res.end('{"status":"ok"}');
        const handler = handlers[url.pathname];
        if (!handler) { res.statusCode = 404; return res.end('{"error":"Not found."}'); }
        let body;
        try {
            const raw = await readBody(req);
            try { body = raw ? JSON.parse(raw) : undefined; } catch { body = raw; }
        } catch { res.statusCode = 413; return res.end('{"error":"Too large."}'); }
        const adapted = {
            status(code) { res.statusCode = code; return this; },
            setHeader: (k, v) => res.setHeader(k, v),
            json(data) { res.end(JSON.stringify(data)); }
        };
        try {
            return await handler({ method: req.method, url: req.url, headers: req.headers, body }, adapted);
        } catch (error) {
            console.error(error);
            res.statusCode = 500;
            return res.end('{"error":"Server error."}');
        }
    });
    const port = Number(process.env.PORT) || 3000;
    server.listen(port, process.env.HOST || "127.0.0.1", () => console.log(`Listening on ${port}: ${Object.keys(handlers).join(", ")}`));
    return server;
};

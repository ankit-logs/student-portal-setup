// API server: runs the /api functions. The website itself is served from S3.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

// Load .env.local / .env for local use. On a server, real environment variables win.
let loadedFrom = null;
for (const name of [".env.local", ".env"]) {
    const file = path.join(__dirname, name);
    if (!fs.existsSync(file)) continue;
    loadedFrom = name;
    for (const line of fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) {
            process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
        }
    }
    break;
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const functions = { auth: require("./api/auth"), portal: require("./api/portal"), staff: require("./api/staff") };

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

const server = http.createServer(async (req, res) => {
    secure(res);
    let url;
    try { url = new URL(req.url, "http://localhost"); } catch { res.statusCode = 400; return res.end("Bad request"); }

    if (url.pathname === "/api/health") {
        res.setHeader("Content-Type", "application/json");
        return res.end('{"status":"ok"}');
    }

    if (url.pathname.startsWith("/api/")) {
        const handler = functions[url.pathname.slice(5)];
        if (!handler) { res.statusCode = 404; res.setHeader("Content-Type", "application/json"); return res.end('{"error":"Not found."}'); }
        let body;
        try {
            const raw = await readBody(req);
            try { body = raw ? JSON.parse(raw) : undefined; } catch { body = raw; }
        } catch { res.statusCode = 413; return res.end("Too large"); }
        const adapted = {
            status(code) { res.statusCode = code; return this; },
            setHeader: (k, v) => res.setHeader(k, v),
            json(data) { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(data)); }
        };
        try {
            return await handler({ method: req.method, url: req.url, headers: req.headers, body }, adapted);
        } catch (error) {
            console.error(error);
            res.statusCode = 500;
            return res.end("Server error");
        }
    }

    res.statusCode = 404;
    res.end("Not found");
});

server.listen(PORT, HOST, () => {
    console.log(`Running at http://localhost:${PORT}`);
    const problems = [];
    if (!loadedFrom && !process.env.DATABASE_URL) problems.push("No .env.local file found. Create it (see .env.example) and restart.");
    else if (loadedFrom) console.log(`Settings loaded from ${loadedFrom}`);
    const email = (process.env.ADMIN_EMAIL || "").trim();
    const password = process.env.ADMIN_PASSWORD || process.env.ADMIN_TOKEN || "";
    if (!email) problems.push("ADMIN_EMAIL is not set, so admin sign-in is off.");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push(`ADMIN_EMAIL "${email}" is not a valid email address.`);
    if (password.length < 10) problems.push("The admin password is missing or shorter than 10 characters. Set ADMIN_PASSWORD.");
    if ((process.env.SESSION_SECRET || process.env.ADMIN_TOKEN || "").length < 32) problems.push("Set SESSION_SECRET to a random value of 32 or more characters.");
    if (!process.env.DATABASE_URL) problems.push("DATABASE_URL is not set. Accounts, registrations and admin data need it.");
    if (!problems.length) console.log(`Admin sign-in: ${email} (password from ${process.env.ADMIN_PASSWORD ? "ADMIN_PASSWORD" : "ADMIN_TOKEN"})`);
    else { console.log("\nPlease fix these, then restart:"); problems.forEach((p) => console.log("  - " + p)); }
});

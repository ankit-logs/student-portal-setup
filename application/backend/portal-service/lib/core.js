const crypto = require("node:crypto");
const { neon } = require("@neondatabase/serverless");

const COOKIE = "ak_session";
const MAX_AGE = 60 * 60 * 8; // 8 hours
let schemaPromise;

function respond(res, status, body) {
    res.setHeader("Cache-Control", "no-store");
    res.status(status).json(body);
}

function fail(status, message) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
}

function getDatabase() {
    if (!process.env.DATABASE_URL) throw fail(503, "Storage is not configured. Set DATABASE_URL.");
    return neon(process.env.DATABASE_URL);
}

async function createSchema(sql) {
    await sql`CREATE TABLE IF NOT EXISTS registrations (
        id BIGSERIAL PRIMARY KEY, first_name VARCHAR(80) NOT NULL, last_name VARCHAR(80) NOT NULL,
        email VARCHAR(254) NOT NULL, course VARCHAR(120) NOT NULL, qualification VARCHAR(120) NOT NULL,
        phone VARCHAR(40) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`ALTER TABLE registrations ADD COLUMN IF NOT EXISTS status VARCHAR(12) NOT NULL DEFAULT 'new'`;
    await sql`ALTER TABLE registrations ADD COLUMN IF NOT EXISTS notes VARCHAR(2000) NOT NULL DEFAULT ''`;
    await sql`CREATE TABLE IF NOT EXISTS students (
        id BIGSERIAL PRIMARY KEY, first_name VARCHAR(80) NOT NULL, last_name VARCHAR(80) NOT NULL,
        email VARCHAR(254) NOT NULL UNIQUE, password_hash VARCHAR(200) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS timetable_slots (
        id BIGSERIAL PRIMARY KEY, course VARCHAR(120) NOT NULL, day VARCHAR(9) NOT NULL,
        start_time VARCHAR(5) NOT NULL, end_time VARCHAR(5) NOT NULL, title VARCHAR(120) NOT NULL,
        room VARCHAR(60) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS library_items (
        id BIGSERIAL PRIMARY KEY, title VARCHAR(200) NOT NULL, author VARCHAR(120) NOT NULL,
        type VARCHAR(40) NOT NULL, shelf VARCHAR(20) NOT NULL, copies INTEGER NOT NULL CHECK (copies > 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS loans (
        id BIGSERIAL PRIMARY KEY, student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        item_id BIGINT NOT NULL REFERENCES library_items(id) ON DELETE CASCADE,
        borrowed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), due_at TIMESTAMPTZ NOT NULL, returned_at TIMESTAMPTZ)`;
    await sql`CREATE TABLE IF NOT EXISTS results (
        id BIGSERIAL PRIMARY KEY, email VARCHAR(254) NOT NULL, module VARCHAR(120) NOT NULL,
        term VARCHAR(60) NOT NULL, mark VARCHAR(40) NOT NULL, grade VARCHAR(20) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS fees (
        id BIGSERIAL PRIMARY KEY, email VARCHAR(254) NOT NULL, item VARCHAR(120) NOT NULL,
        amount INTEGER NOT NULL CHECK (amount >= 0), status VARCHAR(4) NOT NULL CHECK (status IN ('paid','due')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS announcements (
        id BIGSERIAL PRIMARY KEY, title VARCHAR(120) NOT NULL, audience VARCHAR(120) NOT NULL DEFAULT 'All courses',
        body VARCHAR(1000) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS support_tickets (
        id BIGSERIAL PRIMARY KEY, student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        subject VARCHAR(120) NOT NULL, message VARCHAR(2000) NOT NULL,
        status VARCHAR(8) NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
        reply VARCHAR(2000), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
}

function ensureSchema(sql) {
    if (!schemaPromise) {
        schemaPromise = createSchema(sql).catch((error) => {
            schemaPromise = undefined;
            throw error;
        });
    }
    return schemaPromise;
}

function sessionSecret() {
    const secret = process.env.SESSION_SECRET || process.env.ADMIN_TOKEN;
    if (!secret || secret.length < 32) {
        throw fail(503, "Sessions are not configured. Set SESSION_SECRET to a random secret of at least 32 characters.");
    }
    return secret;
}

function sign(value) {
    return crypto.createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function createSession(studentId) {
    const payload = `${studentId}.${Math.floor(Date.now() / 1000) + MAX_AGE}`;
    return `${payload}.${sign(payload)}`;
}

function readCookie(req, name) {
    const header = (req.headers && req.headers.cookie) || "";
    const found = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
    return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

function verifySigned(value) {
    const parts = String(value || "").split(".");
    if (parts.length !== 3) return null;
    const payload = `${parts[0]}.${parts[1]}`;
    const given = Buffer.from(parts[2]);
    const expected = Buffer.from(sign(payload));
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
    if (Number(parts[1]) < Date.now() / 1000) return null;
    return parts[0];
}

function readSession(req) {
    const id = verifySigned(readCookie(req, COOKIE));
    return id && /^\d+$/.test(id) ? id : null;
}

function setCookie(req, res, value, maxAge, name = COOKIE, sameSite = "Lax") {
    const secure = (req.headers && req.headers["x-forwarded-proto"]) === "https" ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=${maxAge}${secure}`);
}

const ADMIN_COOKIE = "ak_admin";

function createAdminSession() {
    const payload = `admin.${Math.floor(Date.now() / 1000) + MAX_AGE}`;
    return `${payload}.${sign(payload)}`;
}

function hasAdminSession(req) {
    return verifySigned(readCookie(req, ADMIN_COOKIE)) === "admin";
}

function safeEqual(a, b) {
    const hash = (v) => crypto.createHash("sha256").update(String(v)).digest();
    return crypto.timingSafeEqual(hash(a), hash(b));
}

function adminEmail() {
    return String(process.env.ADMIN_EMAIL || process.env.ADMIN_ID || "").trim().toLowerCase();
}

function isAdminEmail(value) {
    const expected = adminEmail();
    return Boolean(expected) && safeEqual(String(value || "").trim().toLowerCase(), expected);
}

function adminPasswordValid(password) {
    const expected = process.env.ADMIN_PASSWORD || process.env.ADMIN_TOKEN;
    if (!expected || expected.length < 10 || typeof password !== "string" || !password) return false;
    return safeEqual(password, expected);
}

function adminCredentialsValid(id, password) {
    const idOk = isAdminEmail(id);
    const passwordOk = adminPasswordValid(password);
    return idOk && passwordOk;
}

// Limits repeated wrong logins per IP (in memory; add a firewall rule for production).
const failures = new Map();
function loginThrottle(req) {
    // Each trusted proxy appends one address, so count from the right: visitors can fake the left side.
    // 1 = Nginx (default). 2 = CloudFront then ALB.
    const chain = String((req.headers && req.headers["x-forwarded-for"]) || "local").split(",");
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
    const ip = chain[Math.max(0, chain.length - hops)].trim();
    const entry = failures.get(ip);
    if (entry && entry.resetAt < Date.now()) failures.delete(ip);
    return { ip, blocked: Boolean(failures.get(ip) && failures.get(ip).count >= 10) };
}
function recordLoginFailure(ip) {
    const entry = failures.get(ip) || { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
    entry.count += 1;
    failures.set(ip, entry);
}
function clearLoginFailures(ip) { failures.delete(ip); }

function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    return `${salt.toString("hex")}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}

function verifyPassword(password, stored) {
    const [saltHex, hashHex] = String(stored || "").split(":");
    if (!saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
    return crypto.timingSafeEqual(actual, expected);
}

function cleanText(value, maxLength) {
    if (typeof value !== "string") return null;
    const cleaned = value.trim();
    return cleaned && cleaned.length <= maxLength ? cleaned : null;
}

function parseBody(body) {
    if (typeof body === "string") {
        try { return JSON.parse(body); } catch { return null; }
    }
    return body && typeof body === "object" ? body : null;
}

function isValidAdminToken(providedToken) {
    const expectedToken = process.env.ADMIN_TOKEN;
    if (!expectedToken || expectedToken.length < 32 || !providedToken) return false;
    const provided = Buffer.from(providedToken);
    const expected = Buffer.from(expectedToken);
    return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

// Opens the database and schema, answering with an error response on failure.
async function connect(res, { needsSession }) {
    try {
        const sql = getDatabase();
        if (needsSession) sessionSecret();
        await ensureSchema(sql);
        return sql;
    } catch (error) {
        console.error("Service is unavailable.");
        respond(res, error.statusCode || 503, {
            error: error.statusCode ? error.message : "Storage is unavailable. Check the database configuration."
        });
        return null;
    }
}

module.exports = {
    respond, fail, getDatabase, ensureSchema, sessionSecret, createSession, readSession, setCookie,
    hashPassword, verifyPassword, cleanText, parseBody, isValidAdminToken, connect, MAX_AGE,
    ADMIN_COOKIE, createAdminSession, hasAdminSession, adminCredentialsValid,
    isAdminEmail, adminPasswordValid, loginThrottle, recordLoginFailure, clearLoginFailures
};

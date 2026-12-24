const assert = require("node:assert/strict");
const { test } = require("node:test");

process.env.DATABASE_URL = "postgres://test";
process.env.ADMIN_TOKEN = "0123456789abcdef0123456789abcdef";
process.env.SESSION_SECRET = "abcdef0123456789abcdef0123456789";

let log = [];
const databaseModule = require.resolve("@neondatabase/serverless");
require.cache[databaseModule] = {
    id: databaseModule, filename: databaseModule, loaded: true,
    exports: {
        neon: () => async (strings, ...values) => {
            const query = strings.join("?").replace(/\s+/g, " ").trim();
            log.push({ query, values });
            if (query.startsWith("SELECT id, email")) return [{ id: "7", email: "riley@example.com", first_name: "Riley", last_name: "Chen" }];
            if (query.startsWith("SELECT id, module")) return [{ id: "1", module: "Maths", term: "T1", mark: "78%", grade: "A" }];
            if (query.startsWith("INSERT INTO library_items")) return [{ id: "3" }];
            if (query.startsWith("INSERT INTO announcements")) return [{ id: "9" }];
            if (query.startsWith("UPDATE timetable_slots")) return [{ id: "4" }];
            if (query.startsWith("SELECT DISTINCT course")) return [{ course: "Engineering" }];
            if (query.startsWith("SELECT id, title, audience")) return [
                { id: "1", title: "Everyone", audience: "All courses", body: "a", created_at: "2026-01-01" },
                { id: "2", title: "Engineering only", audience: "Engineering", body: "b", created_at: "2026-01-01" },
                { id: "3", title: "Nursing only", audience: "Nursing", body: "c", created_at: "2026-01-01" }];
            if (query.startsWith("SELECT COUNT(*)")) return [{ n: "0" }];
            return [];
        }
    }
};
const core = require("../shared/core");
const portal = require("./all").portal;
const staff = require("./all").staff;

async function call(handler, method, url, body, headers) {
    const res = { statusCode: 200, headers: {}, status(c) { this.statusCode = c; return this; }, setHeader(k, v) { this.headers[k] = v; }, json(b) { this.body = b; return this; } };
    await handler({ method, url, body, headers: headers || {} }, res);
    return res;
}
const staffAuth = { authorization: "Bearer " + process.env.ADMIN_TOKEN };
const cookie = () => ({ cookie: "ak_session=" + encodeURIComponent(core.createSession("7")) });

test("portal requires a signed-in student", async () => {
    assert.equal((await call(portal, "GET", "/api/portal?resource=results")).statusCode, 401);
    assert.equal((await call(portal, "GET", "/api/portal?resource=results", undefined, { cookie: "ak_session=bad.1.sig" })).statusCode, 401);
});

test("results are scoped to the signed-in student's email", async () => {
    log = [];
    const res = await call(portal, "GET", "/api/portal?resource=results", undefined, cookie());
    assert.equal(res.statusCode, 200);
    const query = log.find((l) => l.query.startsWith("SELECT id, module"));
    assert.deepEqual(query.values, ["riley@example.com"]);
});

test("portal validates input and rejects unknown resources", async () => {
    assert.equal((await call(portal, "POST", "/api/portal?resource=borrow", { itemId: "1; DROP TABLE" }, cookie())).statusCode, 400);
    assert.equal((await call(portal, "POST", "/api/portal?resource=tickets", { subject: "", message: "x" }, cookie())).statusCode, 400);
    assert.equal((await call(portal, "GET", "/api/portal?resource=nope", undefined, cookie())).statusCode, 405);
});

test("staff endpoints need the admin token and validate fields", async () => {
    assert.equal((await call(staff, "GET", "/api/staff?resource=library")).statusCode, 401);
    const bad = await call(staff, "POST", "/api/staff?resource=library", { title: "A", author: "B", type: "Book", shelf: "S1", copies: 0 }, staffAuth);
    assert.equal(bad.statusCode, 400);
    log = [];
    const ok = await call(staff, "POST", "/api/staff?resource=library", { title: "A", author: "B", type: "Book", shelf: "S1", copies: 2 }, staffAuth);
    assert.equal(ok.statusCode, 201);
    assert.deepEqual(log.find((l) => l.query.startsWith("INSERT INTO library_items")).values, ["A", "B", "Book", "S1", 2]);
});

test("admin signs in with ID and password and gets a separate session cookie", async () => {
    process.env.ADMIN_EMAIL = "principal@school.com";
    const bad = await call(staff, "POST", "/api/staff?action=login", { id: "principal@school.com", password: "wrong" });
    assert.equal(bad.statusCode, 401);
    const wrongId = await call(staff, "POST", "/api/staff?action=login", { id: "other@school.com", password: process.env.ADMIN_TOKEN });
    assert.equal(wrongId.statusCode, 401);
    const ok = await call(staff, "POST", "/api/staff?action=login", { id: "principal@school.com", password: process.env.ADMIN_TOKEN });
    assert.equal(ok.statusCode, 200);
    assert.match(ok.headers["Set-Cookie"], /HttpOnly; SameSite=Strict/);
    const adminCookie = { cookie: ok.headers["Set-Cookie"].split(";")[0] };
    assert.equal((await call(staff, "GET", "/api/staff?action=me", undefined, adminCookie)).statusCode, 200);
    assert.equal((await call(staff, "GET", "/api/staff?resource=registrations", undefined, adminCookie)).statusCode, 200);
    // a student session must not open the admin area
    assert.equal((await call(staff, "GET", "/api/staff?action=me", undefined, cookie())).statusCode, 401);
    assert.equal((await call(staff, "GET", "/api/staff?resource=students", undefined, cookie())).statusCode, 401);
});

test("registration edits are validated", async () => {
    const full = { first_name: "A", last_name: "B", email: "a@b.co", phone: "5550100", course: "X", qualification: "Y", status: "admitted", notes: "" };
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=registrations&id=5", { ...full, status: "hacked" }, staffAuth)).statusCode, 400);
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=registrations&id=5", { ...full, email: "nope" }, staffAuth)).statusCode, 400);
});

test("admin can sign in even when the database is not configured", async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    process.env.ADMIN_EMAIL = "principal@school.com";
    const auth = require("./all").auth;
    const res = await call(auth, "POST", "/api/auth?action=login", { email: "Principal@School.com", password: process.env.ADMIN_TOKEN });
    process.env.DATABASE_URL = saved;
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.role, "admin");
});

test("registration happens inside the portal using the account's name and email", async () => {
    log = [];
    const ok = await call(portal, "POST", "/api/portal?resource=register", { course: "Engineering", qualification: "Diploma", phone: "+91 98765 43210" }, cookie());
    assert.equal(ok.statusCode, 201);
    const insert = log.find((l) => l.query.startsWith("INSERT INTO registrations"));
    assert.deepEqual(insert.values, ["Riley", "Chen", "riley@example.com", "Engineering", "Diploma", "+91 98765 43210"]);
    const bad = await call(portal, "POST", "/api/portal?resource=register", { course: "Engineering", qualification: "Diploma", phone: "dddddd" }, cookie());
    assert.equal(bad.statusCode, 400);
    assert.equal((await call(portal, "POST", "/api/portal?resource=register", { course: "X", qualification: "Y", phone: "5550100" })).statusCode, 401);
});

test("admin can list and return loans", async () => {
    assert.equal((await call(staff, "GET", "/api/staff?resource=loans")).statusCode, 401);
    assert.equal((await call(staff, "GET", "/api/staff?resource=loans", undefined, staffAuth)).statusCode, 200);
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=loans&id=abc", {}, staffAuth)).statusCode, 400);
});

test("announcements reach only the audiences they are meant for", async () => {
    assert.equal((await call(portal, "GET", "/api/portal?resource=announcements")).statusCode, 401);
    const res = await call(portal, "GET", "/api/portal?resource=announcements", undefined, cookie());
    assert.deepEqual(res.body.announcements.map((a) => a.title), ["Everyone", "Engineering only"]);
});

test("admin can post announcements and edit entries, with validation", async () => {
    assert.equal((await call(staff, "POST", "/api/staff?resource=announcements", { title: "", audience: "All courses", body: "x" }, staffAuth)).statusCode, 400);
    log = [];
    const ok = await call(staff, "POST", "/api/staff?resource=announcements", { title: "Hello", audience: "All courses", body: "Welcome" }, staffAuth);
    assert.equal(ok.statusCode, 201);
    assert.deepEqual(log.find((l) => l.query.startsWith("INSERT INTO announcements")).values, ["Hello", "All courses", "Welcome"]);
    const slot = { course: "Engineering", day: "Monday", start_time: "09:00", end_time: "10:00", title: "Maths", room: "1" };
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=timetable&id=4", { ...slot, day: "Funday" }, staffAuth)).statusCode, 400);
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=timetable&id=4", slot, staffAuth)).statusCode, 200);
    assert.equal((await call(staff, "PATCH", "/api/staff?resource=timetable&id=4", slot)).statusCode, 401);
});

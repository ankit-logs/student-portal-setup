const assert = require("node:assert/strict");
const { test } = require("node:test");

process.env.DATABASE_URL = "postgres://test";
process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef";

const students = [];
const databaseModule = require.resolve("@neondatabase/serverless");
require.cache[databaseModule] = {
    id: databaseModule, filename: databaseModule, loaded: true,
    exports: {
        neon: () => async (strings, ...values) => {
            const query = strings.join("?").replace(/\s+/g, " ").trim();
            if (query.startsWith("INSERT INTO students")) {
                if (students.some((s) => s.email === values[2])) throw Object.assign(new Error("dup"), { code: "23505" });
                students.push({ id: students.length + 1, first_name: values[0], last_name: values[1], email: values[2], password_hash: values[3] });
                return [{ id: students.length }];
            }
            if (query.startsWith("SELECT id, password_hash")) return students.filter((s) => s.email === values[0]);
            if (query.startsWith("SELECT first_name")) return students.filter((s) => String(s.id) === String(values[0]));
            if (query.startsWith("SELECT course")) return [{ course: "Engineering", qualification: "Diploma", created_at: new Date().toISOString() }];
            return [];
        }
    }
};
const handler = require("../api/auth");

async function call(action, method, body, cookie) {
    const res = { statusCode: 200, headers: {}, status(c) { this.statusCode = c; return this; }, setHeader(k, v) { this.headers[k] = v; }, json(b) { this.body = b; return this; } };
    await handler({ url: "/api/auth?action=" + action, method, body, headers: cookie ? { cookie } : {} }, res);
    return res;
}

test("signup, session, me, logout and login flow", async () => {
    const signup = await call("signup", "POST", { firstName: "Riley", lastName: "Chen", email: "Riley@Example.com", password: "correct horse" });
    assert.equal(signup.statusCode, 201);
    assert.equal(signup.headers["Set-Cookie"], undefined, "signing up must not log the student in");
    const first = await call("login", "POST", { email: "riley@example.com", password: "correct horse" });
    assert.equal(first.statusCode, 200);
    const cookie = first.headers["Set-Cookie"].split(";")[0];
    assert.match(first.headers["Set-Cookie"], /HttpOnly/);
    assert.ok(!students[0].password_hash.includes("correct horse"));

    const me = await call("me", "GET", undefined, cookie);
    assert.equal(me.statusCode, 200);
    assert.equal(me.body.student.email, "riley@example.com");
    assert.equal(me.body.registrations.length, 1);

    assert.equal((await call("me", "GET")).statusCode, 401);
    assert.equal((await call("me", "GET", undefined, cookie.slice(0, -2) + "xx")).statusCode, 401);
    assert.equal((await call("signup", "POST", { firstName: "A", lastName: "B", email: "riley@example.com", password: "another pass" })).statusCode, 409);
    assert.equal((await call("login", "POST", { email: "riley@example.com", password: "wrong password" })).statusCode, 401);
    assert.equal((await call("login", "POST", { email: "nobody@example.com", password: "wrong password" })).statusCode, 401);
    assert.equal((await call("login", "POST", { email: "RILEY@example.com", password: "correct horse" })).statusCode, 200);
    assert.equal((await call("logout", "POST")).statusCode, 200);
});

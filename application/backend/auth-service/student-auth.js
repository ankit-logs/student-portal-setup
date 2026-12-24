const {
    respond, ensureSchema, getDatabase, sessionSecret, createSession, readSession, setCookie,
    hashPassword, verifyPassword, cleanText, parseBody, MAX_AGE,
    ADMIN_COOKIE, createAdminSession, isAdminEmail, adminPasswordValid,
    loginThrottle, recordLoginFailure, clearLoginFailures
} = require("../shared/core");

// Used so that unknown emails cost the same time as wrong passwords.
const DUMMY_HASH = hashPassword("not-a-real-password");

module.exports = async function handler(req, res) {
    const action = new URL(req.url || "/", "http://localhost").searchParams.get("action");
    const allowed = action === "me" ? "GET" : "POST";
    if (!["me", "signup", "login", "logout"].includes(action) || req.method !== allowed) {
        res.setHeader("Allow", allowed);
        return respond(res, 405, { error: "Method not allowed." });
    }

    if (action === "logout") {
        setCookie(req, res, "", 0);
        return respond(res, 200, { message: "Signed out." });
    }

    // Admin sign-in is checked first and needs no database, so it works even if storage is misconfigured.
    if (action === "login") {
        const early = parseBody(req.body);
        const earlyEmail = cleanText(early && early.email, 254);
        if (earlyEmail && isAdminEmail(earlyEmail)) {
            const guard = loginThrottle(req);
            if (guard.blocked) return respond(res, 429, { error: "Too many failed attempts. Try again in 15 minutes." });
            if (!adminPasswordValid(typeof early.password === "string" ? early.password : "")) {
                recordLoginFailure(guard.ip);
                return respond(res, 401, { error: "Incorrect email or password." });
            }
            try {
                sessionSecret();
            } catch (error) {
                return respond(res, 503, { error: error.message });
            }
            clearLoginFailures(guard.ip);
            setCookie(req, res, createAdminSession(), MAX_AGE, ADMIN_COOKIE, "Strict");
            return respond(res, 200, { message: "Signed in.", role: "admin" });
        }
    }

    let sql;
    try {
        sql = getDatabase();
        sessionSecret();
        await ensureSchema(sql);
    } catch (error) {
        console.error("Account service is unavailable.");
        return respond(res, error.statusCode || 503, {
            error: error.statusCode ? error.message : "Account storage is unavailable. Check the database configuration."
        });
    }

    try {
        if (action === "me") {
            const id = readSession(req);
            if (!id) return respond(res, 401, { error: "Please sign in." });
            const students = await sql`SELECT first_name, last_name, email FROM students WHERE id = ${id}`;
            if (!students.length) return respond(res, 401, { error: "Please sign in." });
            const student = students[0];
            const registrations = await sql`
                SELECT course, qualification, status, created_at FROM registrations
                WHERE email = ${student.email} ORDER BY created_at DESC
            `;
            return respond(res, 200, {
                student: { firstName: student.first_name, lastName: student.last_name, email: student.email },
                registrations
            });
        }

        const body = parseBody(req.body);
        const email = cleanText(body && body.email, 254);
        const password = typeof (body && body.password) === "string" ? body.password : "";
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return respond(res, 400, { error: "Enter a valid email address." });
        }
        let throttle;
        if (action === "login") {
            throttle = loginThrottle(req);
            if (throttle.blocked) return respond(res, 429, { error: "Too many failed attempts. Try again in 15 minutes." });
        } else if (isAdminEmail(email)) {
            return respond(res, 409, { error: "This email can't be used for a student account." });
        }
        if (password.length < 8 || password.length > 128) {
            if (throttle) recordLoginFailure(throttle.ip);
            return respond(res, action === "login" ? 401 : 400, {
                error: action === "login" ? "Incorrect email or password." : "Choose a password of 8 to 128 characters."
            });
        }

        if (action === "signup") {
            const firstName = cleanText(body.firstName, 80);
            const lastName = cleanText(body.lastName, 80);
            if (!firstName || !lastName) return respond(res, 400, { error: "Enter your first and last name." });
            try {
                const rows = await sql`
                    INSERT INTO students (first_name, last_name, email, password_hash)
                    VALUES (${firstName}, ${lastName}, ${email.toLowerCase()}, ${hashPassword(password)})
                    RETURNING id
                `;
                return respond(res, 201, { message: "Account created. Please log in." });
            } catch (error) {
                if (error && error.code === "23505") {
                    return respond(res, 409, { error: "An account with this email already exists. Try signing in." });
                }
                throw error;
            }
        }

        const rows = await sql`SELECT id, password_hash FROM students WHERE email = ${email.toLowerCase()}`;
        const valid = verifyPassword(password, rows.length ? rows[0].password_hash : DUMMY_HASH);
        if (!rows.length || !valid) {
            recordLoginFailure(throttle.ip);
            return respond(res, 401, { error: "Incorrect email or password." });
        }
        clearLoginFailures(throttle.ip);
        setCookie(req, res, createSession(rows[0].id), MAX_AGE);
        return respond(res, 200, { message: "Signed in.", role: "student" });
    } catch {
        console.error("Account request failed.");
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }
};

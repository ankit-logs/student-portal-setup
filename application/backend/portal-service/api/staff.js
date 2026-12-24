const {
    respond, cleanText, parseBody, isValidAdminToken, connect, hashPassword, setCookie, sessionSecret,
    ADMIN_COOKIE, createAdminSession, hasAdminSession, adminCredentialsValid,
    loginThrottle, recordLoginFailure, clearLoginFailures
} = require("../lib/core");

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ID = /^\d{1,18}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const text = (max) => (v) => cleanText(v, max);
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const time = (v) => (typeof v === "string" && TIME.test(v) ? v : null);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };
const phone = (v) => { const p = cleanText(v, 40); return p && /^[+\d().\-\s]{7,40}$/.test(p) && (p.match(/\d/g) || []).length >= 7 ? p : null; };
const integer = (min, max) => (v) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

const resources = {
    timetable: {
        fields: { course: text(120), day: oneOf(DAYS), start_time: time, end_time: time, title: text(120), room: text(60) },
        list: (sql) => sql`SELECT * FROM timetable_slots ORDER BY course, start_time LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO timetable_slots (course, day, start_time, end_time, title, room)
            VALUES (${v.course}, ${v.day}, ${v.start_time}, ${v.end_time}, ${v.title}, ${v.room}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE timetable_slots SET course = ${v.course}, day = ${v.day}, start_time = ${v.start_time},
            end_time = ${v.end_time}, title = ${v.title}, room = ${v.room} WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM timetable_slots WHERE id = ${id}::bigint RETURNING id`
    },
    library: {
        fields: { title: text(200), author: text(120), type: text(40), shelf: text(20), copies: integer(1, 999) },
        list: (sql) => sql`SELECT i.id, i.title, i.author, i.type, i.shelf, i.copies,
                COUNT(l.id) FILTER (WHERE l.returned_at IS NULL) AS on_loan
            FROM library_items i LEFT JOIN loans l ON l.item_id = i.id GROUP BY i.id ORDER BY i.title LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO library_items (title, author, type, shelf, copies)
            VALUES (${v.title}, ${v.author}, ${v.type}, ${v.shelf}, ${v.copies}) RETURNING id`,
        notFound: "Not found, or the copies are fewer than the books currently on loan.",
        update: (sql, id, v) => sql`UPDATE library_items SET title = ${v.title}, author = ${v.author}, type = ${v.type}, shelf = ${v.shelf}, copies = ${v.copies}
            WHERE id = ${id}::bigint
              AND ${v.copies}::int >= (SELECT COUNT(*) FROM loans WHERE item_id = ${id}::bigint AND returned_at IS NULL) RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM library_items WHERE id = ${id}::bigint RETURNING id`
    },
    results: {
        fields: { email, module: text(120), term: text(60), mark: text(40), grade: text(20) },
        list: (sql) => sql`SELECT * FROM results ORDER BY created_at DESC LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO results (email, module, term, mark, grade)
            VALUES (${v.email}, ${v.module}, ${v.term}, ${v.mark}, ${v.grade}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE results SET email = ${v.email}, module = ${v.module}, term = ${v.term}, mark = ${v.mark}, grade = ${v.grade}
            WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM results WHERE id = ${id}::bigint RETURNING id`
    },
    fees: {
        fields: { email, item: text(120), amount: integer(0, 10000000), status: oneOf(["paid", "due"]) },
        list: (sql) => sql`SELECT * FROM fees ORDER BY created_at DESC LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO fees (email, item, amount, status)
            VALUES (${v.email}, ${v.item}, ${v.amount}, ${v.status}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE fees SET email = ${v.email}, item = ${v.item}, amount = ${v.amount}, status = ${v.status}
            WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM fees WHERE id = ${id}::bigint RETURNING id`,
        patch: (sql, id, b) => {
            const status = oneOf(["paid", "due"])(b.status);
            return status && sql`UPDATE fees SET status = ${status} WHERE id = ${id}::bigint RETURNING id`;
        }
    },
    stats: {
        fields: {},
        list: (sql) => sql`SELECT
            (SELECT COUNT(*) FROM registrations) AS registrations,
            (SELECT COUNT(*) FROM registrations WHERE status = 'new') AS new_registrations,
            (SELECT COUNT(*) FROM students) AS students,
            (SELECT COUNT(*) FROM support_tickets WHERE status = 'open') AS open_tickets,
            (SELECT COUNT(*) FROM library_items) AS library_items,
            (SELECT COUNT(*) FROM loans WHERE returned_at IS NULL) AS active_loans,
            (SELECT COALESCE(SUM(amount), 0) FROM fees WHERE status = 'due') AS fees_due`
    },
    registrations: {
        fields: {},
        list: (sql) => sql`SELECT r.id, r.first_name, r.last_name, r.email, r.phone, r.course, r.qualification,
                r.status, r.notes, r.created_at,
                EXISTS (SELECT 1 FROM students s WHERE s.email = LOWER(r.email)) AS has_account
            FROM registrations r ORDER BY r.created_at DESC LIMIT 2000`,
        remove: (sql, id) => sql`DELETE FROM registrations WHERE id = ${id}::bigint RETURNING id`,
        patch: (sql, id, b) => {
            const v = {
                first_name: text(80)(b.first_name), last_name: text(80)(b.last_name), email: email(b.email),
                phone: phone(b.phone), course: text(120)(b.course), qualification: text(120)(b.qualification),
                status: oneOf(["new", "contacted", "admitted", "rejected"])(b.status),
                notes: b.notes === undefined || b.notes === "" ? "" : cleanText(b.notes, 2000)
            };
            if (Object.values(v).some((x) => x === null)) return null;
            return sql`UPDATE registrations SET first_name = ${v.first_name}, last_name = ${v.last_name}, email = ${v.email},
                phone = ${v.phone}, course = ${v.course}, qualification = ${v.qualification}, status = ${v.status}, notes = ${v.notes}
                WHERE id = ${id}::bigint RETURNING id`;
        }
    },
    students: {
        fields: {},
        list: (sql) => sql`SELECT s.id, s.first_name, s.last_name, s.email, s.created_at,
                (SELECT COUNT(*) FROM loans l WHERE l.student_id = s.id AND l.returned_at IS NULL) AS active_loans
            FROM students s ORDER BY s.created_at DESC LIMIT 2000`,
        remove: (sql, id) => sql`DELETE FROM students WHERE id = ${id}::bigint RETURNING id`,
        patch: (sql, id, b) => {
            const password = typeof b.password === "string" && b.password.length >= 8 && b.password.length <= 128 ? b.password : null;
            return password && sql`UPDATE students SET password_hash = ${hashPassword(password)} WHERE id = ${id}::bigint RETURNING id`;
        }
    },
    announcements: {
        fields: { title: text(120), audience: text(120), body: text(1000) },
        list: (sql) => sql`SELECT * FROM announcements ORDER BY created_at DESC LIMIT 200`,
        insert: (sql, v) => sql`INSERT INTO announcements (title, audience, body) VALUES (${v.title}, ${v.audience}, ${v.body}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE announcements SET title = ${v.title}, audience = ${v.audience}, body = ${v.body} WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM announcements WHERE id = ${id}::bigint RETURNING id`
    },
    loans: {
        fields: {},
        list: (sql) => sql`SELECT l.id, i.title, s.first_name, s.last_name, s.email, l.borrowed_at, l.due_at, l.returned_at
            FROM loans l JOIN library_items i ON i.id = l.item_id JOIN students s ON s.id = l.student_id
            ORDER BY (l.returned_at IS NOT NULL), l.due_at LIMIT 500`,
        patch: (sql, id) => sql`UPDATE loans SET returned_at = NOW() WHERE id = ${id}::bigint AND returned_at IS NULL RETURNING id`
    },
    tickets: {
        fields: {},
        list: (sql) => sql`SELECT t.id, t.subject, t.message, t.status, t.reply, t.created_at,
                s.first_name, s.last_name, s.email
            FROM support_tickets t JOIN students s ON s.id = t.student_id ORDER BY t.created_at DESC LIMIT 500`,
        patch: (sql, id, b) => {
            const reply = b.reply === undefined || b.reply === "" ? null : cleanText(b.reply, 2000);
            const status = b.status === undefined ? (reply ? "answered" : null) : oneOf(["open", "answered", "closed"])(b.status);
            if (!status || (b.reply && !reply)) return null;
            return sql`UPDATE support_tickets SET status = ${status}, reply = COALESCE(${reply}, reply)
                WHERE id = ${id}::bigint RETURNING id`;
        }
    }
};

module.exports = async function handler(req, res) {
    const url = new URL(req.url || "/", "http://localhost");
    const action = url.searchParams.get("action");
    const method = req.method;

    try {
        sessionSecret();
    } catch (error) {
        return respond(res, 503, { error: error.message });
    }

    if (action === "login" || action === "logout" || action === "me") {
        const expected = action === "me" ? "GET" : "POST";
        if (method !== expected) { res.setHeader("Allow", expected); return respond(res, 405, { error: "Method not allowed." }); }
        if (action === "logout") {
            setCookie(req, res, "", 0, ADMIN_COOKIE, "Strict");
            return respond(res, 200, { message: "Signed out." });
        }
        if (action === "me") {
            return hasAdminSession(req) ? respond(res, 200, { ok: true }) : respond(res, 401, { error: "Admin sign-in required." });
        }
        const { ip, blocked } = loginThrottle(req);
        if (blocked) return respond(res, 429, { error: "Too many failed attempts. Try again in 15 minutes." });
        const body = parseBody(req.body) || {};
        if (!adminCredentialsValid(body.id, body.password)) {
            recordLoginFailure(ip);
            return respond(res, 401, { error: "Incorrect admin ID or password." });
        }
        clearLoginFailures(ip);
        setCookie(req, res, createAdminSession(), 60 * 60 * 8, ADMIN_COOKIE, "Strict");
        return respond(res, 200, { message: "Signed in." });
    }

    const resource = resources[url.searchParams.get("resource")];
    const id = url.searchParams.get("id");
    const allowed = resource && (method === "GET" || (method === "POST" && resource.insert) ||
        (method === "DELETE" && resource.remove) || (method === "PATCH" && (resource.patch || resource.update)));
    if (!allowed) {
        res.setHeader("Allow", "GET, POST, PATCH, DELETE");
        return respond(res, 405, { error: "Method not allowed." });
    }

    const match = (req.headers && req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
    if (!hasAdminSession(req) && !isValidAdminToken(match && match[1])) {
        return respond(res, 401, { error: "Admin sign-in required." });
    }

    const body = parseBody(req.body) || {};
    const fullEdit = method === "PATCH" && resource.update && Object.keys(resource.fields).every((k) => body[k] !== undefined);
    let values;
    if (method === "POST" || fullEdit) {
        values = {};
        for (const [name, check] of Object.entries(resource.fields)) {
            values[name] = check(body[name]);
            if (values[name] === null) return respond(res, 400, { error: `Check the "${name.replace("_", " ")}" field.` });
        }
    }
    if ((method === "DELETE" || method === "PATCH") && !ID.test(id || "")) return respond(res, 400, { error: "Invalid id." });

    const sql = await connect(res, { needsSession: false });
    if (!sql) return;

    try {
        if (method === "GET") return respond(res, 200, { rows: await resource.list(sql) });
        if (method === "POST") {
            const rows = await resource.insert(sql, values);
            return respond(res, 201, { id: rows[0].id });
        }
        if (method === "DELETE") {
            const rows = await resource.remove(sql, id);
            return rows.length ? respond(res, 200, { deleted: true }) : respond(res, 404, { error: "Not found." });
        }
        const query = fullEdit ? resource.update(sql, id, values) : resource.patch && resource.patch(sql, id, body);
        if (!query) return respond(res, 400, { error: "Check the values you entered." });
        const rows = await query;
        return rows.length ? respond(res, 200, { updated: true }) : respond(res, 404, { error: resource.notFound || "Not found." });
    } catch {
        console.error("Staff request failed.");
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }
};

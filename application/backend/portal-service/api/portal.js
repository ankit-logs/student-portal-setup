const { respond, readSession, cleanText, parseBody, connect } = require("../lib/core");

const ID = /^\d{1,18}$/;

module.exports = async function handler(req, res) {
    const resource = new URL(req.url || "/", "http://localhost").searchParams.get("resource");
    const routes = {
        "GET timetable": timetable, "GET library": library, "GET loans": loans, "GET results": results,
        "GET fees": fees, "GET announcements": announcements, "GET tickets": tickets, "POST register": register, "POST borrow": borrow, "POST return": giveBack, "POST tickets": newTicket
    };
    const route = routes[`${req.method} ${resource}`];
    if (!route) {
        res.setHeader("Allow", "GET, POST");
        return respond(res, 405, { error: "Method not allowed." });
    }

    const sql = await connect(res, { needsSession: true });
    if (!sql) return;

    let student;
    try {
        const id = readSession(req);
        const rows = id ? await sql`SELECT id, email, first_name, last_name FROM students WHERE id = ${id}` : [];
        if (!rows.length) return respond(res, 401, { error: "Please sign in." });
        student = rows[0];
    } catch {
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }

    try {
        return await route(sql, student, parseBody(req.body), res);
    } catch {
        console.error("Portal request failed.");
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }
};

async function timetable(sql, student, body, res) {
    const regs = await sql`SELECT DISTINCT course FROM registrations WHERE email = ${student.email}`;
    const courses = new Set(regs.map((r) => r.course));
    const slots = await sql`SELECT id, course, day, start_time, end_time, title, room FROM timetable_slots ORDER BY start_time`;
    return respond(res, 200, {
        courses: [...courses],
        slots: slots.filter((s) => courses.has(s.course) || s.course.toLowerCase() === "all courses")
    });
}

async function library(sql, student, body, res) {
    const items = await sql`
        SELECT i.id, i.title, i.author, i.type, i.shelf,
               i.copies - COUNT(l.id) FILTER (WHERE l.returned_at IS NULL) AS available
        FROM library_items i LEFT JOIN loans l ON l.item_id = i.id
        GROUP BY i.id ORDER BY i.title LIMIT 500
    `;
    return respond(res, 200, { items: items.map((i) => ({ ...i, available: Math.max(0, Number(i.available)) })) });
}

async function loans(sql, student, body, res) {
    const rows = await sql`
        SELECT l.id, i.title, i.author, l.borrowed_at, l.due_at, l.returned_at
        FROM loans l JOIN library_items i ON i.id = l.item_id
        WHERE l.student_id = ${student.id} ORDER BY l.borrowed_at DESC LIMIT 50
    `;
    return respond(res, 200, { loans: rows });
}

async function results(sql, student, body, res) {
    const rows = await sql`SELECT id, module, term, mark, grade FROM results WHERE email = ${student.email} ORDER BY term, module`;
    return respond(res, 200, { results: rows });
}

async function fees(sql, student, body, res) {
    const rows = await sql`SELECT id, item, amount, status, created_at FROM fees WHERE email = ${student.email} ORDER BY created_at DESC`;
    return respond(res, 200, { fees: rows });
}

async function tickets(sql, student, body, res) {
    const rows = await sql`
        SELECT id, subject, message, status, reply, created_at FROM support_tickets
        WHERE student_id = ${student.id} ORDER BY created_at DESC LIMIT 50
    `;
    return respond(res, 200, { tickets: rows });
}

async function borrow(sql, student, body, res) {
    const itemId = body && String(body.itemId);
    if (!ID.test(itemId || "")) return respond(res, 400, { error: "Choose a book to borrow." });
    const rows = await sql`
        INSERT INTO loans (student_id, item_id, due_at)
        SELECT ${student.id}::bigint, i.id, NOW() + INTERVAL '14 days'
        FROM library_items i
        WHERE i.id = ${itemId}::bigint
          AND i.copies > (SELECT COUNT(*) FROM loans WHERE item_id = i.id AND returned_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM loans WHERE item_id = i.id AND student_id = ${student.id}::bigint AND returned_at IS NULL)
          AND (SELECT COUNT(*) FROM loans WHERE student_id = ${student.id}::bigint AND returned_at IS NULL) < 5
        RETURNING id, due_at
    `;
    if (!rows.length) {
        return respond(res, 409, { error: "That item isn't available, you already have it, or you've reached the limit of 5 loans." });
    }
    return respond(res, 201, { message: "Borrowed. Return it by the due date.", due_at: rows[0].due_at });
}

async function giveBack(sql, student, body, res) {
    const loanId = body && String(body.loanId);
    if (!ID.test(loanId || "")) return respond(res, 400, { error: "Choose a loan to return." });
    const rows = await sql`
        UPDATE loans SET returned_at = NOW()
        WHERE id = ${loanId}::bigint AND student_id = ${student.id}::bigint AND returned_at IS NULL RETURNING id
    `;
    if (!rows.length) return respond(res, 404, { error: "That loan was not found." });
    return respond(res, 200, { message: "Returned. Thank you." });
}

async function newTicket(sql, student, body, res) {
    const subject = cleanText(body && body.subject, 120);
    const message = cleanText(body && body.message, 2000);
    if (!subject || !message) return respond(res, 400, { error: "Enter a subject and a message." });
    const open = await sql`SELECT COUNT(*) AS n FROM support_tickets WHERE student_id = ${student.id} AND status = 'open'`;
    if (Number(open[0].n) >= 10) return respond(res, 429, { error: "You have 10 open requests. Please wait for replies first." });
    await sql`INSERT INTO support_tickets (student_id, subject, message) VALUES (${student.id}, ${subject}, ${message})`;
    return respond(res, 201, { message: "Request sent. Staff will reply here." });
}

async function register(sql, student, body, res) {
    const course = cleanText(body && body.course, 120);
    const qualification = cleanText(body && body.qualification, 120);
    const phone = cleanText(body && body.phone, 40);
    if (!course || !qualification || !phone) return respond(res, 400, { error: "Complete every field before submitting." });
    if (!/^[+\d().\-\s]{7,40}$/.test(phone) || (phone.match(/\d/g) || []).length < 7) {
        return respond(res, 400, { error: "Enter a valid phone number using digits only." });
    }
    const existing = await sql`SELECT id FROM registrations WHERE email = ${student.email} AND course = ${course} LIMIT 1`;
    if (existing.length) return respond(res, 409, { error: "You have already registered for this course." });
    await sql`
        INSERT INTO registrations (first_name, last_name, email, course, qualification, phone)
        VALUES (${student.first_name}, ${student.last_name}, ${student.email}, ${course}, ${qualification}, ${phone})
    `;
    return respond(res, 201, { message: "Your registration was received. Our team will be in touch." });
}

async function announcements(sql, student, body, res) {
    const regs = await sql`SELECT DISTINCT course FROM registrations WHERE email = ${student.email}`;
    const courses = new Set(regs.map((r) => r.course));
    const rows = await sql`SELECT id, title, audience, body, created_at FROM announcements ORDER BY created_at DESC LIMIT 50`;
    return respond(res, 200, { announcements: rows.filter((a) => a.audience.toLowerCase() === "all courses" || courses.has(a.audience)).slice(0, 10) });
}

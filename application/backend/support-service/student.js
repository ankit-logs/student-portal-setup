// What a student can do in support-service
const { respond, cleanText } = require("../shared/core");

async function tickets(sql, student, body, res) {
    const rows = await sql`
        SELECT id, subject, message, status, reply, created_at FROM support_tickets
        WHERE student_id = ${student.id} ORDER BY created_at DESC LIMIT 50
    `;
    return respond(res, 200, { tickets: rows });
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

module.exports = {
    "GET tickets": tickets,
    "POST tickets": newTicket
};

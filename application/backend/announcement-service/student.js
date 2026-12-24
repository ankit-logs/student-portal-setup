// What a student can do in announcement-service
const { respond } = require("../shared/core");

async function announcements(sql, student, body, res) {
    const regs = await sql`SELECT DISTINCT course FROM registrations WHERE email = ${student.email}`;
    const courses = new Set(regs.map((r) => r.course));
    const rows = await sql`SELECT id, title, audience, body, created_at FROM announcements ORDER BY created_at DESC LIMIT 50`;
    return respond(res, 200, { announcements: rows.filter((a) => a.audience.toLowerCase() === "all courses" || courses.has(a.audience)).slice(0, 10) });
}

module.exports = {
    "GET announcements": announcements
};

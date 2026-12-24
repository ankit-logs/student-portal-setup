// What a student can do in timetable-service
const { respond } = require("../shared/core");

async function timetable(sql, student, body, res) {
    const regs = await sql`SELECT DISTINCT course FROM registrations WHERE email = ${student.email}`;
    const courses = new Set(regs.map((r) => r.course));
    const slots = await sql`SELECT id, course, day, start_time, end_time, title, room FROM timetable_slots ORDER BY start_time`;
    return respond(res, 200, {
        courses: [...courses],
        slots: slots.filter((s) => courses.has(s.course) || s.course.toLowerCase() === "all courses")
    });
}

module.exports = {
    "GET timetable": timetable
};

// What a student can do in registration-service
const { respond, cleanText } = require("../shared/core");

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

module.exports = {
    "POST register": register
};

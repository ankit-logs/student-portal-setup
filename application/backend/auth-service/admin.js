// What the admin can do in auth-service
const { cleanText, hashPassword } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };

module.exports = {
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
    }
};

// What the admin can do in support-service
const { cleanText } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };

module.exports = {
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

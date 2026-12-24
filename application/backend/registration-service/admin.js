// What the admin can do in registration-service
const { cleanText } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (max) => (v) => cleanText(v, max);
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };
const phone = (v) => { const p = cleanText(v, 40); return p && /^[+\d().\-\s]{7,40}$/.test(p) && (p.match(/\d/g) || []).length >= 7 ? p : null; };

module.exports = {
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
    }
};

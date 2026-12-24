// What the admin can do in result-service
const { cleanText } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (max) => (v) => cleanText(v, max);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };

module.exports = {
    results: {
        fields: { email, module: text(120), term: text(60), mark: text(40), grade: text(20) },
        list: (sql) => sql`SELECT * FROM results ORDER BY created_at DESC LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO results (email, module, term, mark, grade)
            VALUES (${v.email}, ${v.module}, ${v.term}, ${v.mark}, ${v.grade}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE results SET email = ${v.email}, module = ${v.module}, term = ${v.term}, mark = ${v.mark}, grade = ${v.grade}
            WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM results WHERE id = ${id}::bigint RETURNING id`
    }
};

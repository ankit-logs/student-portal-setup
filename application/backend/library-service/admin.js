// What the admin can do in library-service
const { cleanText } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (max) => (v) => cleanText(v, max);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };
const integer = (min, max) => (v) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

module.exports = {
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
    loans: {
        fields: {},
        list: (sql) => sql`SELECT l.id, i.title, s.first_name, s.last_name, s.email, l.borrowed_at, l.due_at, l.returned_at
            FROM loans l JOIN library_items i ON i.id = l.item_id JOIN students s ON s.id = l.student_id
            ORDER BY (l.returned_at IS NOT NULL), l.due_at LIMIT 500`,
        patch: (sql, id) => sql`UPDATE loans SET returned_at = NOW() WHERE id = ${id}::bigint AND returned_at IS NULL RETURNING id`
    }
};

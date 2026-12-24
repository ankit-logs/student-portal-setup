// What the admin can do in fee-service
const { cleanText } = require("../shared/core");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (max) => (v) => cleanText(v, max);
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const email = (v) => { const e = cleanText(v, 254); return e && EMAIL.test(e) ? e.toLowerCase() : null; };
const integer = (min, max) => (v) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

module.exports = {
    fees: {
        fields: { email, item: text(120), amount: integer(0, 10000000), status: oneOf(["paid", "due"]) },
        list: (sql) => sql`SELECT * FROM fees ORDER BY created_at DESC LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO fees (email, item, amount, status)
            VALUES (${v.email}, ${v.item}, ${v.amount}, ${v.status}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE fees SET email = ${v.email}, item = ${v.item}, amount = ${v.amount}, status = ${v.status}
            WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM fees WHERE id = ${id}::bigint RETURNING id`,
        patch: (sql, id, b) => {
            const status = oneOf(["paid", "due"])(b.status);
            return status && sql`UPDATE fees SET status = ${status} WHERE id = ${id}::bigint RETURNING id`;
        }
    }
};

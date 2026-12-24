// What the admin can do in announcement-service
const { cleanText } = require("../shared/core");

const text = (max) => (v) => cleanText(v, max);

module.exports = {
    announcements: {
        fields: { title: text(120), audience: text(120), body: text(1000) },
        list: (sql) => sql`SELECT * FROM announcements ORDER BY created_at DESC LIMIT 200`,
        insert: (sql, v) => sql`INSERT INTO announcements (title, audience, body) VALUES (${v.title}, ${v.audience}, ${v.body}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE announcements SET title = ${v.title}, audience = ${v.audience}, body = ${v.body} WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM announcements WHERE id = ${id}::bigint RETURNING id`
    }
};

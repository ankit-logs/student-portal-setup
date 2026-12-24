// What the admin can do in timetable-service
const { cleanText } = require("../shared/core");

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (max) => (v) => cleanText(v, max);
const oneOf = (list) => (v) => (list.includes(v) ? v : null);
const time = (v) => (typeof v === "string" && TIME.test(v) ? v : null);

module.exports = {
    timetable: {
        fields: { course: text(120), day: oneOf(DAYS), start_time: time, end_time: time, title: text(120), room: text(60) },
        list: (sql) => sql`SELECT * FROM timetable_slots ORDER BY course, start_time LIMIT 1000`,
        insert: (sql, v) => sql`INSERT INTO timetable_slots (course, day, start_time, end_time, title, room)
            VALUES (${v.course}, ${v.day}, ${v.start_time}, ${v.end_time}, ${v.title}, ${v.room}) RETURNING id`,
        update: (sql, id, v) => sql`UPDATE timetable_slots SET course = ${v.course}, day = ${v.day}, start_time = ${v.start_time},
            end_time = ${v.end_time}, title = ${v.title}, room = ${v.room} WHERE id = ${id}::bigint RETURNING id`,
        remove: (sql, id) => sql`DELETE FROM timetable_slots WHERE id = ${id}::bigint RETURNING id`
    }
};

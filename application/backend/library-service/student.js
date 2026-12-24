// What a student can do in library-service
const { respond } = require("../shared/core");

const ID = /^\d{1,18}$/;

async function library(sql, student, body, res) {
    const items = await sql`
        SELECT i.id, i.title, i.author, i.type, i.shelf,
               i.copies - COUNT(l.id) FILTER (WHERE l.returned_at IS NULL) AS available
        FROM library_items i LEFT JOIN loans l ON l.item_id = i.id
        GROUP BY i.id ORDER BY i.title LIMIT 500
    `;
    return respond(res, 200, { items: items.map((i) => ({ ...i, available: Math.max(0, Number(i.available)) })) });
}

async function loans(sql, student, body, res) {
    const rows = await sql`
        SELECT l.id, i.title, i.author, l.borrowed_at, l.due_at, l.returned_at
        FROM loans l JOIN library_items i ON i.id = l.item_id
        WHERE l.student_id = ${student.id} ORDER BY l.borrowed_at DESC LIMIT 50
    `;
    return respond(res, 200, { loans: rows });
}

async function borrow(sql, student, body, res) {
    const itemId = body && String(body.itemId);
    if (!ID.test(itemId || "")) return respond(res, 400, { error: "Choose a book to borrow." });
    const rows = await sql`
        INSERT INTO loans (student_id, item_id, due_at)
        SELECT ${student.id}::bigint, i.id, NOW() + INTERVAL '14 days'
        FROM library_items i
        WHERE i.id = ${itemId}::bigint
          AND i.copies > (SELECT COUNT(*) FROM loans WHERE item_id = i.id AND returned_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM loans WHERE item_id = i.id AND student_id = ${student.id}::bigint AND returned_at IS NULL)
          AND (SELECT COUNT(*) FROM loans WHERE student_id = ${student.id}::bigint AND returned_at IS NULL) < 5
        RETURNING id, due_at
    `;
    if (!rows.length) {
        return respond(res, 409, { error: "That item isn't available, you already have it, or you've reached the limit of 5 loans." });
    }
    return respond(res, 201, { message: "Borrowed. Return it by the due date.", due_at: rows[0].due_at });
}

async function giveBack(sql, student, body, res) {
    const loanId = body && String(body.loanId);
    if (!ID.test(loanId || "")) return respond(res, 400, { error: "Choose a loan to return." });
    const rows = await sql`
        UPDATE loans SET returned_at = NOW()
        WHERE id = ${loanId}::bigint AND student_id = ${student.id}::bigint AND returned_at IS NULL RETURNING id
    `;
    if (!rows.length) return respond(res, 404, { error: "That loan was not found." });
    return respond(res, 200, { message: "Returned. Thank you." });
}

module.exports = {
    "GET library": library,
    "GET loans": loans,
    "POST borrow": borrow,
    "POST return": giveBack
};

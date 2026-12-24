// What a student can do in fee-service
const { respond } = require("../shared/core");

async function fees(sql, student, body, res) {
    const rows = await sql`SELECT id, item, amount, status, created_at FROM fees WHERE email = ${student.email} ORDER BY created_at DESC`;
    return respond(res, 200, { fees: rows });
}

module.exports = {
    "GET fees": fees
};

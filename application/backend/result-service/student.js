// What a student can do in result-service
const { respond } = require("../shared/core");

async function results(sql, student, body, res) {
    const rows = await sql`SELECT id, module, term, mark, grade FROM results WHERE email = ${student.email} ORDER BY term, module`;
    return respond(res, 200, { results: rows });
}

module.exports = {
    "GET results": results
};

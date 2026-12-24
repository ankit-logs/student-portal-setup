const { respond, readSession, parseBody, connect } = require("./core");

// Handles the signed-in student's requests for one service.
module.exports = (routes) => async function handler(req, res) {
    const resource = new URL(req.url || "/", "http://localhost").searchParams.get("resource");
    const route = routes[`${req.method} ${resource}`];
    if (!route) {
        res.setHeader("Allow", "GET, POST");
        return respond(res, 405, { error: "Method not allowed." });
    }

    const sql = await connect(res, { needsSession: true });
    if (!sql) return;

    let student;
    try {
        const id = readSession(req);
        const rows = id ? await sql`SELECT id, email, first_name, last_name FROM students WHERE id = ${id}` : [];
        if (!rows.length) return respond(res, 401, { error: "Please sign in." });
        student = rows[0];
    } catch {
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }

    try {
        return await route(sql, student, parseBody(req.body), res);
    } catch {
        console.error("Portal request failed.");
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }
};

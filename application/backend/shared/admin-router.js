const {
    respond, parseBody, isValidAdminToken, connect, hasAdminSession
} = require("./core");

const ID = /^\d{1,18}$/;

// Handles admin requests for one service. "actions" is only used by auth-service (admin login).
module.exports = (resources, actions) => async function handler(req, res) {
    const url = new URL(req.url || "/", "http://localhost");
    const action = url.searchParams.get("action");
    const method = req.method;

    if (action && actions) return actions(req, res, action);

    const resource = resources[url.searchParams.get("resource")];
    const id = url.searchParams.get("id");
    const allowed = resource && (method === "GET" || (method === "POST" && resource.insert) ||
        (method === "DELETE" && resource.remove) || (method === "PATCH" && (resource.patch || resource.update)));
    if (!allowed) {
        res.setHeader("Allow", "GET, POST, PATCH, DELETE");
        return respond(res, 405, { error: "Method not allowed." });
    }

    const match = (req.headers && req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
    if (!hasAdminSession(req) && !isValidAdminToken(match && match[1])) {
        return respond(res, 401, { error: "Admin sign-in required." });
    }

    const body = parseBody(req.body) || {};
    const fullEdit = method === "PATCH" && resource.update && Object.keys(resource.fields).every((k) => body[k] !== undefined);
    let values;
    if (method === "POST" || fullEdit) {
        values = {};
        for (const [name, check] of Object.entries(resource.fields)) {
            values[name] = check(body[name]);
            if (values[name] === null) return respond(res, 400, { error: `Check the "${name.replace("_", " ")}" field.` });
        }
    }
    if ((method === "DELETE" || method === "PATCH") && !ID.test(id || "")) return respond(res, 400, { error: "Invalid id." });

    const sql = await connect(res, { needsSession: false });
    if (!sql) return;

    try {
        if (method === "GET") return respond(res, 200, { rows: await resource.list(sql) });
        if (method === "POST") {
            const rows = await resource.insert(sql, values);
            return respond(res, 201, { id: rows[0].id });
        }
        if (method === "DELETE") {
            const rows = await resource.remove(sql, id);
            return rows.length ? respond(res, 200, { deleted: true }) : respond(res, 404, { error: "Not found." });
        }
        const query = fullEdit ? resource.update(sql, id, values) : resource.patch && resource.patch(sql, id, body);
        if (!query) return respond(res, 400, { error: "Check the values you entered." });
        const rows = await query;
        return rows.length ? respond(res, 200, { updated: true }) : respond(res, 404, { error: resource.notFound || "Not found." });
    } catch {
        console.error("Staff request failed.");
        return respond(res, 503, { error: "Something went wrong. Please try again later." });
    }
};

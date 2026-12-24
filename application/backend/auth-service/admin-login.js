const {
    respond, parseBody, sessionSecret, setCookie, ADMIN_COOKIE, createAdminSession,
    hasAdminSession, adminCredentialsValid, loginThrottle, recordLoginFailure, clearLoginFailures
} = require("../shared/core");

// Admin login, logout and "who am I".
module.exports = async function adminActions(req, res, action) {
    const method = req.method;
    try {
        sessionSecret();
    } catch (error) {
        return respond(res, 503, { error: error.message });
    }

    if (action === "login" || action === "logout" || action === "me") {
        const expected = action === "me" ? "GET" : "POST";
        if (method !== expected) { res.setHeader("Allow", expected); return respond(res, 405, { error: "Method not allowed." }); }
        if (action === "logout") {
            setCookie(req, res, "", 0, ADMIN_COOKIE, "Strict");
            return respond(res, 200, { message: "Signed out." });
        }
        if (action === "me") {
            return hasAdminSession(req) ? respond(res, 200, { ok: true }) : respond(res, 401, { error: "Admin sign-in required." });
        }
        const { ip, blocked } = loginThrottle(req);
        if (blocked) return respond(res, 429, { error: "Too many failed attempts. Try again in 15 minutes." });
        const body = parseBody(req.body) || {};
        if (!adminCredentialsValid(body.id, body.password)) {
            recordLoginFailure(ip);
            return respond(res, 401, { error: "Incorrect admin ID or password." });
        }
        clearLoginFailures(ip);
        setCookie(req, res, createAdminSession(), 60 * 60 * 8, ADMIN_COOKIE, "Strict");
        return respond(res, 200, { message: "Signed in." });
    }

    return respond(res, 405, { error: "Method not allowed." });
};

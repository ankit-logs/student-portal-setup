const serve = require("../shared/server");
const adminRouter = require("../shared/admin-router");

const handlers = {
    "/api/auth": require("./student-auth"),
    "/api/auth/admin": adminRouter(require("./admin"), require("./admin-login"))
};

if (require.main === module) serve(handlers);
module.exports = handlers;

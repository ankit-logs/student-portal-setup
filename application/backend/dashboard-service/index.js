const serve = require("../shared/server");
const adminRouter = require("../shared/admin-router");

const handlers = {
    "/api/dashboard/admin": adminRouter(require("./admin"))
};

if (require.main === module) serve(handlers);
module.exports = handlers;

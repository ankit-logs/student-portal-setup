const serve = require("../shared/server");
const studentRouter = require("../shared/student-router");
const adminRouter = require("../shared/admin-router");

const handlers = {
    "/api/announcement/student": studentRouter(require("./student")),
    "/api/announcement/admin": adminRouter(require("./admin"))
};

if (require.main === module) serve(handlers);
module.exports = handlers;

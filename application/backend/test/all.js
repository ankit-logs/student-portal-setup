// Joins every service's handlers so the original tests cover all of them.
const studentRouter = require("../shared/student-router");
const adminRouter = require("../shared/admin-router");
const names = ["auth", "registration", "timetable", "library", "result", "fee", "announcement", "support", "dashboard"];
const load = (file) => Object.assign({}, ...names.map((n) => { try { return require(`../${n}-service/${file}`); } catch (e) { if (e.code === "MODULE_NOT_FOUND") return {}; throw e; } }));
exports.portal = studentRouter(load("student"));
exports.staff = adminRouter(load("admin"), require("../auth-service/admin-login"));
exports.auth = require("../auth-service/student-auth");

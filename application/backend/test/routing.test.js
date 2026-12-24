const assert = require("node:assert/strict");
const { test } = require("node:test");

const names = ["auth-service", "registration-service", "timetable-service", "library-service", "result-service", "fee-service", "announcement-service", "support-service", "dashboard-service"];

test("every service serves only its own /api path", () => {
    for (const name of names) {
        const prefix = `/api/${name.replace("-service", "")}`;
        for (const path of Object.keys(require(`../${name}`))) assert.ok(path === prefix || path.startsWith(prefix + "/"), path);
    }
});

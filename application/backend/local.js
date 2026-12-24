// Laptop only: runs all services in one process on port 3000.
const fs = require("node:fs");
const path = require("node:path");
const file = path.join(__dirname, ".env.local");
if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
}
const serve = require("./shared/server");
const names = ["auth-service", "registration-service", "timetable-service", "library-service", "result-service", "fee-service", "announcement-service", "support-service", "dashboard-service"];
serve(Object.assign({}, ...names.map((n) => require(`./${n}`))));

import { useEffect, useMemo, useState, createContext, useContext, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { api, send, staff, money, stamp, dateOf } from "./api.js";
import { Shell, PageHead, Pill, Icon, Count, Empty, Loading, ErrorBox, Providers, useToast, useAsk, useHash, useLoad, ease } from "./ui.jsx";
import "./styles.css";
import "./app.css";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const REG_STATUS = ["new", "contacted", "admitted", "rejected"];
const STATUS_COLOR = { new: "#f4b63f", contacted: "#1f6aa0", admitted: "#2a9d8f", rejected: "#c0392b" };
const StatsCtx = createContext({ stats: {}, refresh: () => {} });

// API list endpoints should return { rows: [...] }. Safely handle missing or malformed rows.
const rowsOf = (response) => Array.isArray(response?.rows) ? response.rows : [];

const AUDIENCES = ["All courses", "Business Administration", "Computer Science", "Engineering", "Health Sciences", "Arts and Humanities", "Other"];
const GENERIC = {
    timetable: { title: "Timetable", text: "Classes students see for their course. Course must match the name they registered with, or use All courses.", icon: "timetable",
        fields: [["course", "Course", "text"], ["day", "Day", DAYS], ["start_time", "Start", "time"], ["end_time", "End", "time"], ["title", "Class", "text"], ["room", "Room", "text"]], cols: ["course", "day", "start_time", "end_time", "title", "room"] },
    library: { title: "Library", text: "Books students can borrow while copies are available.", icon: "library",
        fields: [["title", "Title", "text"], ["author", "Author", "text"], ["type", "Type", ["Book", "Journal", "Anthology", "Other"]], ["shelf", "Shelf", "text"], ["copies", "Copies", "number"]], cols: ["title", "author", "type", "shelf", "copies", "on_loan"] },
    results: { title: "Results", text: "Marks shown to the student who signed up with this email.", icon: "results",
        fields: [["email", "Student email", "email"], ["module", "Module", "text"], ["term", "Term", "text"], ["mark", "Mark", "text"], ["grade", "Grade", "text"]], cols: ["email", "module", "term", "mark", "grade"] },
    announcements: { title: "Announcements", text: "Messages shown on every student's portal home. Pick All courses or just one course.", icon: "announce",
        fields: [["title", "Title", "text"], ["audience", "Audience", AUDIENCES], ["body", "Message", "textarea"]], cols: ["title", "audience", "body", "created_at"] },
    fees: { title: "Fees", text: "Fee items shown to the student with this email. Mark an item paid when payment arrives.", icon: "fees",
        fields: [["email", "Student email", "email"], ["item", "Item", "text"], ["amount", "Amount", "number"], ["status", "Status", ["due", "paid"]]], cols: ["email", "item", "amount", "status"] }
};
const NAVDEF = [["dashboard", "Dashboard", "dashboard"], ["registrations", "Registrations", "registrations"], ["students", "Students", "students"], ["timetable", "Timetable", "timetable"],
    ["library", "Library", "library"], ["loans", "Loans", "loans"], ["results", "Results", "results"], ["fees", "Fees", "fees"], ["announcements", "Announcements", "announce"], ["tickets", "Support", "support"]];

function Async({ q, children }) {
    if (q.loading && !q.data) return <Loading />;
    if (q.error) return <ErrorBox error={q.error} retry={q.reload} />;
    return children(q.data);
}

function Donut({ data }) {
    const total = data.reduce((s, d) => s + d.value, 0), R = 54, C = 2 * Math.PI * R;
    let acc = 0;
    return (
        <div className="row" style={{ gap: 26 }}>
            <div className="ring"><svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r={R} fill="none" stroke="#e8eef4" strokeWidth="18" />
                {total > 0 && data.map((d) => { const len = (d.value / total) * C, off = -acc; acc += len; return <motion.circle key={d.label} cx="75" cy="75" r={R} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={off} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />; })}</svg>
                <div className="c"><div><b><Count value={total} /></b><br /><small className="muted">total</small></div></div></div>
            <div className="legend">{data.map((d) => <div key={d.label}><i style={{ background: d.color }} />{d.label}: <b>{d.value}</b></div>)}</div>
        </div>
    );
}

function Dashboard() {
    const q = useLoad(
        () => Promise.all([
            staff("GET", "stats"),
            staff("GET", "registrations"),
            staff("GET", "tickets")
        ]).then(([s, r, t]) => ({
            s: rowsOf(s)[0] || {},
            regs: rowsOf(r),
            tickets: rowsOf(t).filter((x) => x.status === "open").slice(0, 4)
        })),
        []
    );
    return (
        <Async q={q}>{({ s, regs, tickets }) => {
            const byStatus = REG_STATUS.map((k) => ({ label: k[0].toUpperCase() + k.slice(1), value: regs.filter((r) => r.status === k).length, color: STATUS_COLOR[k] }));
            const courses = Object.entries(regs.reduce((m, r) => ({ ...m, [r.course]: (m[r.course] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
            const max = Math.max(1, ...courses.map((c) => c[1]));
            const tiles = [["Registrations", s.registrations, "registrations"], ["New, not contacted", s.new_registrations, "registrations"], ["Student accounts", s.students, "students"], ["Open requests", s.open_tickets, "tickets"], ["Books on loan", s.active_loans, "loans"], ["Fees outstanding", s.fees_due, "fees", money]];
            return (
                <>
                    <section className="hero-card"><div><h1>Admin dashboard</h1><p>Everything happening across registrations, students and the portal.</p><a className="btn accent" href="#registrations">Review registrations</a></div><motion.img src="/images/admin.svg" alt="" animate={{ y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} /></section>
                    <div className="stats six">{tiles.map(([label, v, to, fmt], i) => (
                        <motion.a key={label} href={`#${to}`} className="stat" style={{ textDecoration: "none", color: "inherit" }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, ease }} whileHover={{ y: -4 }}><b><Count value={v} format={fmt} /></b><span>{label}</span></motion.a>))}</div>
                    <div className="split">
                        <div className="card"><h2>Registrations by status</h2><Donut data={byStatus} /></div>
                        <div className="card"><h2>Popular courses</h2>{!courses.length ? <p className="muted">No registrations yet.</p> : <div className="bars">{courses.map(([name, n]) => <div className="bar" key={name}><div className="row" style={{ justifyContent: "space-between" }}><span>{name}</span><b>{n}</b></div><div className="tr"><motion.i initial={{ width: 0 }} animate={{ width: `${(n / max) * 100}%` }} transition={{ duration: 0.9, ease }} /></div></div>)}</div>}</div>
                    </div>
                    <div className="split" style={{ marginTop: 16 }}>
                        <div className="card"><h2>Latest registrations</h2>{!regs.length ? <p className="muted">Nothing yet.</p> : regs.slice(0, 5).map((r) => <div className="rowcard" style={{ marginBottom: 8 }} key={r.id}><div className="grow"><b>{r.first_name} {r.last_name}</b><span className="muted">{r.course}</span></div><Pill v={r.status} /></div>)}</div>
                        <div className="card"><h2>Open support requests</h2>{!tickets.length ? <p className="muted">All caught up.</p> : tickets.map((t) => <div className="rowcard" style={{ marginBottom: 8 }} key={t.id}><div className="grow"><b>{t.subject}</b><span className="muted">{t.first_name} {t.last_name}</span></div></div>)}<a className="btn ghost sm" href="#tickets">Open support</a></div>
                    </div>
                </>
            );
        }}</Async>
    );
}

function csv(name, columns, rows) {
    const cell = (v) => { let t = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const blob = new Blob([[columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n")], { type: "text/csv" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
}

function Registrations() {
    const toast = useToast(), ask = useAsk(), { refresh } = useContext(StatsCtx);
    const q = useLoad(() => staff("GET", "registrations"), []);
    const [text, setText] = useState(""), [status, setStatus] = useState("all"), [sel, setSel] = useState(null), [form, setForm] = useState(null), [busy, setBusy] = useState(false);
    const rows = rowsOf(q.data);
    const hits = useMemo(() => rows.filter((r) => (status === "all" || r.status === status) && (!text.trim() || [r.first_name, r.last_name, r.email, r.phone, r.course].join(" ").toLowerCase().includes(text.trim().toLowerCase()))), [rows, text, status]);
    const open = (r) => { setSel(r.id); setForm({ first_name: r.first_name, last_name: r.last_name, email: r.email, phone: r.phone, course: r.course, qualification: r.qualification, status: r.status, notes: r.notes || "" }); };
    const current = rows.find((r) => r.id === sel);
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
    async function save() { setBusy(true); try { await staff("PATCH", "registrations", sel, form); toast("Registration saved."); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); } setBusy(false); }
    async function remove() {
        if (!(await ask.confirm({ title: "Delete this registration?", body: `${current.first_name} ${current.last_name}'s registration will be removed. This cannot be undone.`, danger: true, confirmLabel: "Delete" }))) return;
        try { await staff("DELETE", "registrations", sel); toast("Registration deleted."); setSel(null); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); }
    }
    return (
        <>
            <PageHead title="Registrations" text="Click a registration to see and edit its details below."><button className="btn ghost" onClick={() => csv("registrations.csv", ["created_at", "first_name", "last_name", "email", "phone", "course", "qualification", "status", "notes"], hits)}><Icon name="download" size={16} /> Download CSV</button></PageHead>
            <Async q={q}>{() => (
                <>
                    <div className="card stack">
                        <div className="row"><div className="search"><Icon name="search" size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, email, phone or course" aria-label="Search registrations" /></div>
                            <div className="chips">{["all", ...REG_STATUS].map((s) => <button key={s} className={`chip ${status === s ? "on" : ""}`} onClick={() => setStatus(s)}>{s}</button>)}</div></div>
                        {!rows.length ? <Empty img="register" title="No registrations yet" text="They appear here when students register inside their portal." /> : !hits.length ? <p className="muted">No registrations match.</p> : (
                            <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Received</th><th>Name</th><th>Course</th><th>Status</th></tr></thead><tbody>
                                {hits.map((r) => <tr key={r.id} className={`click ${sel === r.id ? "sel" : ""}`} tabIndex={0} aria-label={`Open ${r.first_name} ${r.last_name}`} onClick={() => open(r)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open(r))}><td>{stamp(r.created_at)}</td><td>{r.first_name} {r.last_name}</td><td>{r.course}</td><td><Pill v={r.status} /></td></tr>)}</tbody></table></div>)}
                    </div>
                    <AnimatePresence>{current && form && (
                        <motion.div className="detail" key="detail" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}>
                            <div className="inner" role="region" aria-label="Registration details">
                                <h2 style={{ margin: 0 }}>{current.first_name} {current.last_name}</h2>
                                <p className="muted" style={{ margin: "4px 0 18px" }}>Received {stamp(current.created_at)} · {current.has_account ? "Has a portal account" : "No portal account yet"}</p>
                                <div className="form-grid">
                                    {[["first_name", "First name"], ["last_name", "Last name"], ["email", "Email"], ["phone", "Phone"], ["course", "Course"], ["qualification", "Highest qualification"]].map(([k, l]) => <div className="fi" key={k}><label htmlFor={`d-${k}`}>{l}</label><input id={`d-${k}`} value={form[k]} onChange={set(k)} /></div>)}
                                    <div className="fi"><label htmlFor="d-status">Status</label><select id="d-status" value={form.status} onChange={set("status")}>{REG_STATUS.map((s) => <option key={s}>{s}</option>)}</select></div>
                                    <div className="fi wide"><label htmlFor="d-notes">Internal notes (students can't see these)</label><textarea id="d-notes" maxLength={2000} value={form.notes} onChange={set("notes")} /></div>
                                </div>
                                <div className="row" style={{ marginTop: 18 }}><button className="btn" onClick={save} disabled={busy}>Save changes</button><button className="btn ghost" onClick={() => setSel(null)}>Close</button><button className="btn danger" onClick={remove}><Icon name="trash" size={16} /> Delete registration</button></div>
                            </div>
                        </motion.div>)}</AnimatePresence>
                </>
            )}</Async>
        </>
    );
}

function Students() {
    const toast = useToast(), ask = useAsk(), { refresh } = useContext(StatsCtx);
    const q = useLoad(() => staff("GET", "students"), []);
    const reset = async (s) => {
        const p = await ask.prompt({ title: `New password for ${s.first_name}`, body: `${s.email}. At least 8 characters. Tell the student afterwards.`, type: "text", placeholder: "New password", confirmLabel: "Set password" });
        if (!p) return;
        try { await staff("PATCH", "students", s.id, { password: p }); toast("Password updated."); } catch (e) { toast(e.message, "error"); }
    };
    const del = async (s) => {
        if (!(await ask.confirm({ title: "Delete this account?", body: `${s.email} will lose access. Their loans and support requests are removed too.`, danger: true, confirmLabel: "Delete account" }))) return;
        try { await staff("DELETE", "students", s.id); toast("Account deleted."); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); }
    };
    return (
        <>
            <PageHead title="Students" text="Portal accounts students have created." />
            <Async q={q}>{(data) => { const rows = rowsOf(data); return !rows.length ? <Empty title="No student accounts yet" text="Accounts appear when students sign up." /> : (
                <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Created</th><th>Name</th><th>Email</th><th>Books on loan</th><th /></tr></thead><tbody>
                    {rows.map((s) => <tr key={s.id}><td>{dateOf(s.created_at)}</td><td>{s.first_name} {s.last_name}</td><td>{s.email}</td><td>{s.active_loans}</td><td><div className="row"><button className="btn ghost sm" onClick={() => reset(s)}>Set new password</button><button className="btn danger sm" onClick={() => del(s)}>Delete</button></div></td></tr>)}</tbody></table></div>); }}</Async>
        </>
    );
}

function Generic({ name }) {
    const d = GENERIC[name], toast = useToast(), ask = useAsk(), { refresh } = useContext(StatsCtx);
    const blank = () => Object.fromEntries(d.fields.map(([k, , t]) => [k, Array.isArray(t) ? t[0] : ""]));
    const [f, setF] = useState(blank), [editing, setEditing] = useState(null), [busy, setBusy] = useState(false);
    const q = useLoad(() => staff("GET", name), [name]);
    const run = async (fn, ok) => { try { await fn(); if (ok) toast(ok); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); } };
    const startEdit = (r) => { setEditing(r.id); setF(Object.fromEntries(d.fields.map(([k]) => [k, r[k] == null ? "" : String(r[k])]))); window.scrollTo({ top: 0, behavior: "smooth" }); };
    const reset = () => { setEditing(null); setF(blank()); };
    async function submit(e) {
        e.preventDefault(); setBusy(true);
        await run(async () => { if (editing) await staff("PATCH", name, editing, f); else await staff("POST", name, null, f); reset(); }, editing ? "Changes saved." : "Added.");
        setBusy(false);
    }
    const show = (c, v) => (c === "status" ? <Pill v={v} /> : c === "amount" ? money(v) : c === "created_at" ? dateOf(v) : typeof v === "string" && v.length > 70 ? v.slice(0, 70) + "…" : v);
    return (
        <>
            <PageHead title={d.title} text={d.text} />
            <form className="card" onSubmit={submit}>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}><h2 style={{ margin: 0 }}>{editing ? "Edit entry" : "Add new"}</h2>{editing && <button type="button" className="btn ghost sm" onClick={reset}>Cancel editing</button>}</div>
                <div className="form-grid">
                    {d.fields.map(([k, label, type]) => {
                        const set = (e) => setF({ ...f, [k]: e.target.value });
                        return (
                            <div className={`fi ${type === "textarea" ? "wide" : ""}`} key={k}><label htmlFor={`g-${k}`}>{label}</label>
                                {Array.isArray(type) ? <select id={`g-${k}`} value={f[k]} onChange={set}>{(type.includes(f[k]) ? type : [...type, f[k]]).map((o) => <option key={o}>{o}</option>)}</select>
                                    : type === "textarea" ? <textarea id={`g-${k}`} required maxLength={1000} value={f[k]} onChange={set} />
                                        : <input id={`g-${k}`} type={type} min={type === "number" ? 0 : undefined} required value={f[k]} onChange={set} />}</div>
                        );
                    })}
                    <div><button className="btn" disabled={busy}>{editing ? "Save changes" : "Add"}</button></div>
                </div>
            </form>
            <div style={{ marginTop: 16 }}><Async q={q}>{(data) => { const rows = rowsOf(data); return !rows.length ? <Empty img={name === "announcements" ? "announce" : name === "library" ? "library" : name === "timetable" ? "timetable" : "results"} title="Nothing here yet" text="Use the form above to add the first entry." /> : (
                <div className="card tbl-wrap"><table className="tbl"><thead><tr>{d.cols.map((c) => <th key={c}>{c.replace("_", " ")}</th>)}<th /></tr></thead><tbody>
                    {rows.map((r) => <tr key={r.id} style={editing === r.id ? { background: "var(--tint)" } : undefined}>{d.cols.map((c) => <td key={c}>{show(c, r[c])}</td>)}<td><div className="row">
                        <button className="btn ghost sm" onClick={() => startEdit(r)}>Edit</button>
                        {name === "fees" && <button className="btn ghost sm" onClick={() => run(() => staff("PATCH", "fees", r.id, { status: r.status === "paid" ? "due" : "paid" }))}>{r.status === "paid" ? "Mark due" : "Mark paid"}</button>}
                        <button className="btn danger sm" onClick={async () => { if (await ask.confirm({ title: "Delete this entry?", body: "Students will no longer see it.", danger: true, confirmLabel: "Delete" })) run(() => staff("DELETE", name, r.id).then(() => { if (editing === r.id) reset(); }), "Deleted."); }}>Delete</button></div></td></tr>)}</tbody></table></div>); }}</Async></div>
        </>
    );
}

function Loans() {
    const toast = useToast(), { refresh } = useContext(StatsCtx);
    const q = useLoad(() => staff("GET", "loans"), []);
    const back = async (l) => { try { await staff("PATCH", "loans", l.id); toast("Marked as returned."); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); } };
    return (
        <>
            <PageHead title="Loans" text="Who has which book. Mark a book returned if a student hands it in at the desk." />
            <Async q={q}>{(data) => { const rows = rowsOf(data); return !rows.length ? <Empty img="library" title="No loans yet" text="Borrowed books will be listed here." /> : (
                <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Book</th><th>Student</th><th>Borrowed</th><th>Due</th><th>Status</th><th /></tr></thead><tbody>
                    {rows.map((l) => { const late = !l.returned_at && new Date(l.due_at) < new Date(); return <tr key={l.id}><td>{l.title}</td><td>{l.first_name} {l.last_name}<br /><small className="muted">{l.email}</small></td><td>{dateOf(l.borrowed_at)}</td><td>{dateOf(l.due_at)}</td><td>{l.returned_at ? <Pill v="paid">Returned</Pill> : <Pill v={late ? "overdue" : "open"}>{late ? "Overdue" : "On loan"}</Pill>}</td><td>{!l.returned_at && <button className="btn ghost sm" onClick={() => back(l)}>Mark returned</button>}</td></tr>; })}</tbody></table></div>); }}</Async>
        </>
    );
}

function Tickets() {
    const toast = useToast(), { refresh } = useContext(StatsCtx);
    const q = useLoad(() => staff("GET", "tickets"), []);
    const [drafts, setDrafts] = useState({});
    const patch = async (t, body, ok) => { try { await staff("PATCH", "tickets", t.id, body); toast(ok); q.reload(); refresh(); } catch (e) { toast(e.message, "error"); } };
    return (
        <>
            <PageHead title="Support" text="Requests students send from the portal. Replies appear in their portal." />
            <Async q={q}>{(data) => { const rows = rowsOf(data); return !rows.length ? <Empty img="support" title="No support requests" text="Nothing to answer right now." /> : (
                <div className="stack">{rows.map((t) => { const draft = drafts[t.id] ?? t.reply ?? ""; return (
                    <div className="card" key={t.id}>
                        <div className="row" style={{ justifyContent: "space-between" }}><div><b>{t.subject}</b><br /><small className="muted">{t.first_name} {t.last_name} · {t.email} · {stamp(t.created_at)}</small></div><Pill v={t.status} /></div>
                        <div className="thread"><div className="bubble staff">{t.message}</div></div>
                        <div className="fi" style={{ marginTop: 12 }}><label htmlFor={`t${t.id}`}>Reply</label><textarea id={`t${t.id}`} maxLength={2000} value={draft} onChange={(e) => setDrafts({ ...drafts, [t.id]: e.target.value })} /></div>
                        <div className="row" style={{ marginTop: 12 }}><button className="btn sm" onClick={() => draft.trim() ? patch(t, { reply: draft }, "Reply sent.") : toast("Write a reply first.", "error")}>Send reply</button><button className="btn ghost sm" onClick={() => patch(t, { status: t.status === "closed" ? "open" : "closed" }, t.status === "closed" ? "Reopened." : "Closed.")}>{t.status === "closed" ? "Reopen" : "Close"}</button></div>
                    </div>); })}</div>); }}</Async>
        </>
    );
}

function App() {
    const [ok, setOk] = useState(false);
    const [stats, setStats] = useState({});
    const route = useHash("dashboard", NAVDEF.map((n) => n[0]));
    const refresh = useCallback(() => staff("GET", "stats").then((r) => setStats(r.rows[0])).catch(() => {}), []);
    useEffect(() => { api("/api/auth/admin?action=me").then(() => { setOk(true); refresh(); }).catch(() => {}); }, []);
    useEffect(() => { document.title = `${NAVDEF.find((n) => n[0] === route)[1]} | AK Admin`; }, [route]);
    if (!ok) return <div className="boot"><span className="spin dark" /></div>;
    const nav = NAVDEF.map(([id, label, icon]) => ({ id, label, icon, badge: id === "registrations" ? Number(stats.new_registrations) : id === "tickets" ? Number(stats.open_tickets) : 0 }));
    const logout = async () => { try { await send("/api/auth/admin?action=logout", "POST"); } finally { location.href = "/login.html"; } };
    const views = { dashboard: <Dashboard />, registrations: <Registrations />, students: <Students />, loans: <Loans />, tickets: <Tickets /> };
    return (
        <StatsCtx.Provider value={{ stats, refresh }}>
            <Shell title="Admin" subtitle="Admin" nav={nav} route={route} user={{ name: "Administrator", sub: "Full access", initials: "AD" }} onLogout={logout}>
                {views[route] || <Generic key={route} name={route} />}
            </Shell>
        </StatsCtx.Provider>
    );
}

createRoot(document.getElementById("root")).render(<MotionConfig reducedMotion="user"><Providers><App /></Providers></MotionConfig>);

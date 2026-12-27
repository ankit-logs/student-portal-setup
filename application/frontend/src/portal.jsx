import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig, motion } from "framer-motion";
import { api, send, portal, portalPost, money, dateOf } from "./api.js";
import { Shell, PageHead, Pill, Icon, Count, Empty, Loading, ErrorBox, Providers, useToast, useAsk, useHash, useLoad, ease } from "./ui.jsx";
import "./styles.css";
import "./app.css";

const COURSES = ["Business Administration", "Computer Science", "Engineering", "Health Sciences", "Arts and Humanities", "Other"];
const QUALS = ["Secondary school", "Certificate", "Diploma", "Bachelor's degree", "Master's degree", "Doctorate", "Other"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NAV = [
    ["home", "Home", "home"], ["register", "Register for a course", "register"], ["courses", "My courses", "courses"], ["timetable", "Timetable", "timetable"],
    ["library", "Library", "library"], ["results", "Results", "results"], ["fees", "Fees", "fees"], ["support", "Help and support", "support"], ["profile", "Profile", "profile"]
].map(([id, label, icon]) => ({ id, label, icon }));
const TILES = [
    ["register", "Register for a course", "Choose a course and tell us about yourself.", "register"], ["courses", "My courses", "Track the status of your registrations.", "books"],
    ["timetable", "Timetable", "Your weekly classes at a glance.", "timetable"], ["library", "Library", "Search, borrow and return books.", "library"],
    ["results", "Results", "Marks and grades by module.", "results"], ["support", "Help and support", "Ask the student office a question.", "support"]
];
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const phoneOk = (v) => /^[+\d().\-\s]{7,40}$/.test(v.trim()) && (v.match(/\d/g) || []).length >= 7;

function Async({ q, children, skeleton }) {
    if (q.loading && !q.data) return skeleton || <Loading />;
    if (q.error) return <ErrorBox error={q.error} retry={q.reload} />;
    return children(q.data);
}

function Home({ me }) {
    const q = useLoad(() => Promise.all([portal("loans"), portal("fees"), portal("tickets")]).then(([l, f, t]) => ({
        loans: l.loans.filter((x) => !x.returned_at).length, due: f.fees.filter((x) => x.status === "due").reduce((s, x) => s + x.amount, 0), open: t.tickets.filter((x) => x.status === "open").length
    })), []);
    const ann = useLoad(() => portal("announcements"), []);
    const has = me.registrations.length > 0;
    const d = q.data || {};
    const stats = [["Registrations", me.registrations.length], ["Books on loan", d.loans || 0], ["Fees due", d.due || 0, money], ["Open requests", d.open || 0]];
    return (
        <>
            <section className="hero-card">
                <div>
                    <h1>{greeting()}, {me.student.firstName}</h1>
                    <p>{has ? "Here is everything for your studies in one place." : "You're in. Register for a course to get started."}</p>
                    <a className="btn accent" href={has ? "#timetable" : "#register"}>{has ? "See my timetable" : "Register for a course"}</a>
                </div>
                <motion.img src="/images/books.svg" alt="" animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} />
            </section>
            <div className="stats">
                {stats.map(([label, v, fmt], i) => (
                    <motion.div className="stat" key={label} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, ease }}>
                        <b><Count value={v} format={fmt} /></b><span>{label}</span>
                    </motion.div>
                ))}
            </div>
            <div className="card" style={{ marginBottom: 22 }}>
                <h2><Icon name="announce" size={20} /> Announcements</h2>
                {ann.loading && !ann.data ? <p className="muted">Loading...</p> : ann.error ? <p className="muted">Announcements could not be loaded.</p> : !ann.data.announcements.length ? <p className="muted">No announcements right now.</p> : (
                    <div className="stack">{ann.data.announcements.map((a, i) => (
                        <motion.div className="rowcard" key={a.id} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07, ease }}>
                            <div className="grow"><b>{a.title}{Date.now() - new Date(a.created_at) < 3 * 864e5 && <> <Pill v="open">New</Pill></>}</b><span className="muted" style={{ whiteSpace: "pre-wrap" }}>{a.body}</span><small className="muted">{dateOf(a.created_at)}{a.audience.toLowerCase() !== "all courses" ? ` · ${a.audience}` : ""}</small></div>
                        </motion.div>))}</div>)}
            </div>
            <motion.div className="tiles" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } } }}>
                {TILES.map(([id, title, text, img]) => (
                    <motion.a key={id} href={`#${id}`} className="tile" variants={{ h: { opacity: 0, y: 24 }, s: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }} whileTap={{ scale: 0.98 }}>
                        <div className="art"><img src={`/images/${img}.svg`} alt="" /></div>
                        <div className="t"><strong>{title}</strong><span>{text}</span></div>
                    </motion.a>
                ))}
            </motion.div>
        </>
    );
}

function Register({ me, reloadMe }) {
    const toast = useToast();
    const [f, setF] = useState({ course: "", qualification: "", phone: "", consent: false });
    const [err, setErr] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
    async function submit(e) {
        e.preventDefault();
        if (!f.course || !f.qualification) return setErr("Choose a course and your highest qualification.");
        if (!phoneOk(f.phone)) return setErr("Enter a valid phone number using digits only, for example +91 98765 43210.");
        if (!f.consent) return setErr("Please agree to be contacted about this registration.");
        setBusy(true); setErr("");
        try {
            await portalPost("register", { course: f.course, qualification: f.qualification, phone: f.phone });
            await reloadMe(); toast("Registration received. Our team will be in touch."); location.hash = "courses";
        } catch (error) { setErr(error.message); setBusy(false); }
    }
    return (
        <>
            <PageHead title="Register for a course" text={`Registering as ${me.student.firstName} ${me.student.lastName} (${me.student.email}).`} />
            <div className="split">
                <form className="card stack" onSubmit={submit} noValidate>
                    <div className="fl"><select id="r-course" value={f.course} onChange={set("course")} required><option value="" />{COURSES.map((c) => <option key={c}>{c}</option>)}</select><label htmlFor="r-course">Course</label></div>
                    <div className="fl"><select id="r-qual" value={f.qualification} onChange={set("qualification")} required><option value="" />{QUALS.map((c) => <option key={c}>{c}</option>)}</select><label htmlFor="r-qual">Highest qualification</label></div>
                    <div className="fl"><input id="r-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} value={f.phone} onChange={set("phone")} placeholder=" " /><label htmlFor="r-phone">Phone number</label></div>
                    <label className="row"><input type="checkbox" checked={f.consent} onChange={set("consent")} /> I agree to be contacted about this registration.</label>
                    {err && <motion.p role="alert" className="lg-note error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{err}</motion.p>}
                    <button className="btn" disabled={busy}>{busy ? <span className="spin" /> : "Submit registration"}</button>
                </form>
                <div className="card center"><img src="/images/register.svg" alt="" style={{ width: "80%" }} /><p className="muted">Your information is used only to process your registration.</p></div>
            </div>
        </>
    );
}

const STEP = { new: 0, contacted: 1, admitted: 2, rejected: 0 };
function Courses({ me }) {
    if (!me.registrations.length) return <><PageHead title="My courses" /><Empty img="register" title="No registrations yet" text="Register for a course and its progress will show here."><a className="btn" href="#register">Register for a course</a></Empty></>;
    return (
        <>
            <PageHead title="My courses" text="Where each registration stands."><a className="btn ghost" href="#register"><Icon name="register" size={16} /> Register for another</a></PageHead>
            <div className="stack">
                {me.registrations.map((r, i) => {
                    const at = STEP[r.status] ?? 0;
                    return (
                        <motion.div className="card" key={r.course + r.created_at} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, ease }}>
                            <div className="row" style={{ justifyContent: "space-between" }}><div><h2 style={{ margin: 0 }}>{r.course}</h2><span className="muted">{r.qualification} · registered {dateOf(r.created_at)}</span></div>{r.status === "rejected" ? <Pill v="rejected">Not accepted</Pill> : <Pill v={r.status}>{["Received", "Contacted", "Admitted"][at]}</Pill>}</div>
                            {r.status !== "rejected" && (<><div className="steps-bar">{[0, 1, 2].map((s) => (<span key={s} style={{ display: "contents" }}>{s > 0 && <span className="ln"><motion.i initial={{ width: 0 }} animate={{ width: at >= s ? "100%" : 0 }} transition={{ duration: 0.7, delay: 0.3 + s * 0.3 }} style={{ display: "block", height: "100%" }} /></span>}<span className={`dot ${at >= s ? "on" : ""}`}>{at >= s ? "✓" : s + 1}</span></span>))}</div><div className="steps-lab"><span>Received</span><span>Contacted</span><span>Admitted</span></div></>)}
                        </motion.div>
                    );
                })}
            </div>
        </>
    );
}

function Timetable() {
    const q = useLoad(() => portal("timetable"), []);
    const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
    return (
        <>
            <PageHead title="Timetable" text="Classes for the courses you registered for." />
            <Async q={q}>{({ slots, courses }) => {
                if (!slots.length) return <Empty img="timetable" title="Nothing scheduled yet" text={courses.length ? "No classes have been published for your course yet. Check back soon." : "Register for a course to see its timetable."} />;
                const days = DAYS.filter((d, i) => i < 5 || slots.some((s) => s.day === d));
                return (
                    <motion.div className="week" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.06 } } }}>
                        {days.map((d) => (
                            <motion.div key={d} className={`day ${d === today ? "today" : ""}`} variants={{ h: { opacity: 0, y: 18 }, s: { opacity: 1, y: 0 } }}>
                                <h3>{d}{d === today && <Pill v="open">Today</Pill>}</h3>
                                {slots.filter((s) => s.day === d).sort((a, b) => a.start_time.localeCompare(b.start_time)).map((s) => <div className="klass" key={s.id}><b>{s.title}</b><small>{s.start_time} – {s.end_time} · {s.room}</small></div>)}
                                {!slots.some((s) => s.day === d) && <small className="muted">No classes</small>}
                            </motion.div>
                        ))}
                    </motion.div>
                );
            }}</Async>
        </>
    );
}

function Library() {
    const toast = useToast();
    const [text, setText] = useState("");
    const q = useLoad(() => Promise.all([portal("library"), portal("loans")]).then(([a, b]) => ({ items: a.items, loans: b.loans })), []);
    const act = async (fn, ok) => { try { await fn(); toast(ok); q.reload(); } catch (e) { toast(e.message, "error"); } };
    return (
        <>
            <PageHead title="Library" text="Loans last 14 days, up to 5 at a time." />
            <Async q={q}>{({ items, loans }) => {
                const active = loans.filter((l) => !l.returned_at);
                const hits = items.filter((b) => [b.title, b.author, b.type].join(" ").toLowerCase().includes(text.trim().toLowerCase()));
                return (
                    <div className="stack">
                        <div className="card"><h2>My loans</h2>{!active.length ? <p className="muted">Nothing on loan right now.</p> : <div className="stack">{active.map((l) => {
                            const days = Math.ceil((new Date(l.due_at) - Date.now()) / 864e5);
                            return <div className="rowcard" key={l.id}><div className="grow"><b>{l.title}</b><span className="muted">{l.author} · due {dateOf(l.due_at)}</span></div><Pill v={days < 0 ? "overdue" : days <= 2 ? "due" : "paid"}>{days < 0 ? `${-days} days overdue` : `${days} days left`}</Pill><button className="btn ghost sm" onClick={() => act(() => portalPost("return", { loanId: l.id }), "Returned. Thank you.")}>Return</button></div>;
                        })}</div>}</div>
                        <div className="search"><Icon name="search" size={18} /><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by title, author or type" aria-label="Search the library" /></div>
                        {!items.length ? <Empty img="library" title="The catalogue is empty" text="Books will appear here once the library publishes them." /> : !hits.length ? <p className="muted">No matches found.</p> : (
                            <motion.div className="tiles" key={text} initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.04 } } }}>
                                {hits.map((b) => (
                                    <motion.div key={b.id} className="card book" variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0 } }} whileHover={{ y: -4 }}>
                                        <Pill v="open">{b.type}</Pill><h3>{b.title}</h3><span className="muted">{b.author} · shelf {b.shelf}</span>
                                        <div className="avail" aria-hidden="true"><i style={{ width: b.available > 0 ? "100%" : "0" }} /></div>
                                        <div className="row" style={{ justifyContent: "space-between" }}><small className="muted">{b.available > 0 ? `${b.available} available` : "All copies out"}</small><button className="btn sm" disabled={b.available < 1} onClick={() => act(() => portalPost("borrow", { itemId: b.id }), `Borrowed "${b.title}"`)}>Borrow</button></div>
                                    </motion.div>
                                ))}
                            </motion.div>
                        )}
                    </div>
                );
            }}</Async>
        </>
    );
}

function Results() {
    const q = useLoad(() => portal("results"), []);
    return (
        <>
            <PageHead title="Results" text="Marks and grades published for you." />
            <Async q={q}>{({ results }) => !results.length ? <Empty img="results" title="No results yet" text="Your results will appear here when they are published." /> : (
                <div className="stack">{results.map((r, i) => (
                    <motion.div className="rowcard" key={r.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07, ease }}>
                        <span className="grade">{r.grade}</span><div className="grow"><b>{r.module}</b><span className="muted">{r.term}</span></div><b>{r.mark}</b>
                    </motion.div>))}</div>
            )}</Async>
        </>
    );
}

function Fees() {
    const q = useLoad(() => portal("fees"), []);
    return (
        <>
            <PageHead title="Fees" text="Your statement. Payments are recorded by the finance office." />
            <Async q={q}>{({ fees }) => {
                if (!fees.length) return <Empty img="results" title="No fees recorded" text="Nothing is billed to your account." />;
                const total = fees.reduce((s, f) => s + f.amount, 0), paid = fees.filter((f) => f.status === "paid").reduce((s, f) => s + f.amount, 0), pct = total ? paid / total : 1, C = 2 * Math.PI * 62;
                return (
                    <div className="stack">
                        <div className="card row" style={{ gap: 28 }}>
                            <div className="ring"><svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="62" fill="none" stroke="#e4ebf1" strokeWidth="14" /><motion.circle cx="75" cy="75" r="62" fill="none" stroke="#2a9d8f" strokeWidth="14" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - pct) }} transition={{ duration: 1.2, ease }} /></svg><div className="c"><div><b>{Math.round(pct * 100)}%</b><br /><small className="muted">paid</small></div></div></div>
                            <div><p style={{ margin: 0 }} className="muted">Total billed</p><h2 style={{ margin: "0 0 10px" }}>{money(total)}</h2><p style={{ margin: 0 }} className="muted">Outstanding</p><h2 style={{ margin: 0, color: total - paid ? "#8a5a0b" : "#1b6a39" }}>{money(total - paid)}</h2></div>
                        </div>
                        <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Item</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{fees.map((f) => <tr key={f.id}><td>{f.item}</td><td>{money(f.amount)}</td><td><Pill v={f.status} /></td><td>{dateOf(f.created_at)}</td></tr>)}</tbody></table></div>
                    </div>
                );
            }}</Async>
        </>
    );
}

function Support() {
    const toast = useToast();
    const [f, setF] = useState({ subject: "", message: "" });
    const [busy, setBusy] = useState(false);
    const q = useLoad(() => portal("tickets"), []);
    async function submit(e) {
        e.preventDefault();
        if (!f.subject.trim() || !f.message.trim()) return toast("Enter a subject and a message.", "error");
        setBusy(true);
        try { await portalPost("tickets", f); toast("Request sent. Staff will reply here."); setF({ subject: "", message: "" }); q.reload(); } catch (error) { toast(error.message, "error"); }
        setBusy(false);
    }
    return (
        <>
            <PageHead title="Help and support" text="Send a request and read the reply from our team." />
            <div className="stack">
                <form className="card stack" onSubmit={submit}>
                    <div className="fl"><input id="s-sub" maxLength={120} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder=" " /><label htmlFor="s-sub">Subject</label></div>
                    <div className="fi"><label htmlFor="s-msg">Message</label><textarea id="s-msg" maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
                    <div><button className="btn" disabled={busy}>Send request</button></div>
                </form>
                <Async q={q}>{({ tickets }) => !tickets.length ? <Empty img="support" title="No requests yet" text="Questions you send will show up here with our replies." /> : tickets.map((t, i) => (
                    <motion.div className="card" key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                        <div className="row" style={{ justifyContent: "space-between" }}><b>{t.subject}</b><Pill v={t.status} /></div>
                        <div className="thread"><div className="bubble me">{t.message}</div>{t.reply ? <div className="bubble staff"><small className="muted">Staff</small><br />{t.reply}</div> : <small className="muted">Waiting for a reply · sent {dateOf(t.created_at)}</small>}</div>
                    </motion.div>))}</Async>
            </div>
        </>
    );
}

function Profile({ me, onLogout }) {
    return (
        <>
            <PageHead title="Profile" />
            <div className="card row" style={{ gap: 22 }}>
                <span className="avatar" style={{ width: 84, height: 84, fontSize: 30 }}>{me.student.firstName[0]}{me.student.lastName[0]}</span>
                <div className="grow" style={{ flex: 1 }}><h2 style={{ margin: 0 }}>{me.student.firstName} {me.student.lastName}</h2><p className="muted" style={{ margin: "4px 0 12px" }}>{me.student.email} · {me.registrations.length} registration{me.registrations.length === 1 ? "" : "s"}</p><button className="btn ghost" onClick={onLogout}><Icon name="logout" size={16} /> Sign out</button></div>
            </div>
        </>
    );
}


function App() {
    const [me, setMe] = useState(null);
    const [failed, setFailed] = useState(false);
    const [bootError, setBootError] = useState("");

    const route = useHash("home", NAV.map((n) => n.id));

    const loadMe = async () => {
        setFailed(false);
        setBootError("");

        try {
            const data = await api("/api/auth?action=me");

            // Debug: inspect the actual backend response.
            console.log("AUTH ME RESPONSE:", data);

            // Validate the student account before rendering.
            if (!data || !data.student) {
                console.error("Student profile is missing:", data);
                throw new Error(
                    "The server did not return a student profile. Please check your login session and API response."
                );
            }

            if (!Array.isArray(data.registrations)) {
                console.error("Invalid registrations data:", data);
                throw new Error(
                    "Student registration data is missing or invalid."
                );
            }

            if (
                !data.student.firstName ||
                !data.student.lastName ||
                !data.student.email
            ) {
                console.error("Incomplete student information:", data.student);
                throw new Error(
                    "Your student profile is incomplete. Please contact the administrator."
                );
            }

            setMe(data);
            return data;

        } catch (error) {
            setMe(null);
            setFailed(true);
            setBootError(error.message);
            throw error;
        }
    };

    useEffect(() => {
        loadMe().catch((error) => {
            console.error("Student portal loading failed:", error);
        });
    }, []);

    useEffect(() => {
        const n = NAV.find((x) => x.id === route);
        if (n) document.title = `${n.label} | AK`;
    }, [route]);

    if (failed) {
        return (
            <div className="boot">
                <div className="card">
                    <h2>Unable to load your student account</h2>
                    <p>{bootError}</p>
                    <button
                        className="btn"
                        onClick={() => loadMe().catch(console.error)}
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    if (!me) {
        return (
            <div className="boot">
                <span className="spin dark" />
            </div>
        );
    }

    const logout = async () => {
        try {
            await send("/api/auth?action=logout", "POST");
        } finally {
            location.href = "/login.html";
        }
    };

    const user = {
        name: `${me.student.firstName} ${me.student.lastName}`,
        sub: me.student.email,
        initials: `${me.student.firstName[0]}${me.student.lastName[0]}`.toUpperCase()
    };

    const views = {
        home: <Home me={me} />,
        register: <Register me={me} reloadMe={loadMe} />,
        courses: <Courses me={me} />,
        timetable: <Timetable />,
        library: <Library />,
        results: <Results />,
        fees: <Fees />,
        support: <Support />,
        profile: <Profile me={me} onLogout={logout} />
    };

    return (
        <Shell
            title="Portal"
            subtitle="Student portal"
            nav={NAV}
            route={route}
            user={user}
            onLogout={logout}
        >
            {views[route]}
        </Shell>
    );
}


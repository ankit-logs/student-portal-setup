import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "framer-motion";

export const ease = [0.22, 1, 0.36, 1];

const ICONS = {
    home: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", register: "M12 5v14M5 12h14",
    courses: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13", timetable: "M7 3v4m10-4v4M4 9h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    library: "M5 4v16m5-16v16m5-14 4 1-4 14-4-1", results: "M5 20V10m7 10V4m7 16v-7", fees: "M3 7h18v12H3zM3 11h18M7 15h3",
    support: "M4 5h16v11H9l-5 4z", profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0",
    students: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5",
    dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z", loans: "M4 6h16M4 12h16M4 18h10",
    logout: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10", check: "M5 13l4 4L19 7", x: "M6 6l12 12M18 6 6 18",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4", trash: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", download: "M12 4v11m-4-4 4 4 4-4M5 20h14",
    registrations: "M8 3h8l4 4v14H8zM16 3v4h4M4 7v14h12", announce: "M4 11v3a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8"
};
export function Icon({ name, size = 20 }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name] || ""} /></svg>;
}

export function useHash(fallback, ids) {
    const read = () => (ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : fallback);
    const [route, setRoute] = useState(read);
    useEffect(() => { const on = () => { setRoute(read()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
    return route;
}

export function useLoad(fn, deps = []) {
    const [state, setState] = useState({ loading: true });
    const run = useCallback(() => {
        let live = true;
        fn().then((data) => live && setState({ data, loading: false })).catch((error) => live && setState({ error, loading: false }));
        return () => { live = false; };
    }, deps);
    useEffect(() => run(), [run]);
    const reload = useCallback(() => { setState((s) => ({ ...s, reloading: true })); run(); }, [run]);
    return { ...state, reload };
}

export function Count({ value, format }) {
    const [n, setN] = useState(0);
    useEffect(() => { const c = animate(0, Number(value) || 0, { duration: 1.1, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) }); return () => c.stop(); }, [value]);
    return <>{format ? format(n) : n.toLocaleString("en-IN")}</>;
}

export const Skeleton = ({ h = 90, n = 1 }) => <>{Array.from({ length: n }, (_, i) => <div className="sk" key={i} style={{ height: h }} />)}</>;
export const Loading = () => <div className="stack"><Skeleton h={120} /><Skeleton h={70} n={3} /></div>;
export const ErrorBox = ({ error, retry }) => (
    <div className="card center"><p className="muted">{error.message}</p>{retry && <button className="btn" onClick={retry}>Try again</button>}</div>
);
export function Empty({ img = "empty", title, text, children }) {
    return (
        <motion.div className="card empty" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <img src={`/images/${img}.svg`} alt="" />
            <h3>{title}</h3>{text && <p className="muted">{text}</p>}{children}
        </motion.div>
    );
}

/* ----- toasts ----- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function Providers({ children }) {
    const [toasts, setToasts] = useState([]);
    const [dialog, setDialog] = useState(null);
    const toast = useCallback((text, type = "ok") => {
        const id = Math.random();
        setToasts((t) => [...t, { id, text, type }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
    }, []);
    const ask = useRef({
        confirm: (o) => new Promise((resolve) => setDialog({ kind: "confirm", ...o, resolve })),
        prompt: (o) => new Promise((resolve) => setDialog({ kind: "prompt", ...o, resolve }))
    }).current;
    return (
        <ToastCtx.Provider value={toast}>
            <AskCtx.Provider value={ask}>
                {children}
                <div className="toasts" aria-live="polite">
                    <AnimatePresence>
                        {toasts.map((t) => (
                            <motion.div key={t.id} className={`toast ${t.type}`} layout initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}>
                                <Icon name={t.type === "ok" ? "check" : "x"} size={18} />{t.text}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
                <AnimatePresence>{dialog && <Dialog key="d" d={dialog} close={() => setDialog(null)} />}</AnimatePresence>
            </AskCtx.Provider>
        </ToastCtx.Provider>
    );
}
const AskCtx = createContext(null);
export const useAsk = () => useContext(AskCtx);

function Dialog({ d, close }) {
    const [value, setValue] = useState("");
    const done = (result) => { d.resolve(result); close(); };
    useEffect(() => { const k = (e) => e.key === "Escape" && done(d.kind === "confirm" ? false : null); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
    return (
        <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && done(d.kind === "confirm" ? false : null)}>
            <motion.div className="dialog" role="dialog" aria-modal="true" aria-label={d.title} initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }} transition={{ duration: 0.25, ease }}>
                <h3>{d.title}</h3>
                {d.body && <p className="muted">{d.body}</p>}
                {d.kind === "prompt" && <input autoFocus type={d.type || "text"} value={value} onChange={(e) => setValue(e.target.value)} placeholder={d.placeholder} onKeyDown={(e) => e.key === "Enter" && value && done(value)} />}
                <div className="row end">
                    <button className="btn ghost" onClick={() => done(d.kind === "confirm" ? false : null)}>Cancel</button>
                    <button className={`btn ${d.danger ? "danger-solid" : ""}`} autoFocus={d.kind === "confirm"} disabled={d.kind === "prompt" && !value} onClick={() => done(d.kind === "confirm" ? true : value)}>{d.confirmLabel || "Confirm"}</button>
                </div>
            </motion.div>
        </motion.div>
    );
}

/* ----- app shell with animated sidebar ----- */
export function Shell({ title, subtitle, nav, route, user, onLogout, children }) {
    return (
        <div className="app">
            <aside className="side">
                <a className="brand" href="/" aria-label="AK home">
                    <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 17.5 12 5l7 12.5M8.2 12h7.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                    <span>AK<small>{subtitle}</small></span>
                </a>
                <nav aria-label={title}>
                    {nav.map((n) => (
                        <a key={n.id} href={`#${n.id}`} aria-current={route === n.id ? "page" : undefined} className={route === n.id ? "on" : ""}>
                            {route === n.id && <motion.span layoutId="nav-pill" className="pill-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                            <Icon name={n.icon} size={19} /><span className="lbl">{n.label}</span>
                            {n.badge > 0 && <b className="badge">{n.badge}</b>}
                        </a>
                    ))}
                </nav>
                <div className="me">
                    <span className="avatar" aria-hidden="true">{user.initials}</span>
                    <span className="who"><b>{user.name}</b><small>{user.sub}</small></span>
                    <button className="icon-btn" onClick={onLogout} aria-label="Sign out" title="Sign out"><Icon name="logout" size={18} /></button>
                </div>
            </aside>
            <main className="main" id="main">
                <AnimatePresence mode="wait">
                    <motion.div key={route} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease }}>
                        {children}
                    </motion.div>
                </AnimatePresence>
            </main>
        </div>
    );
}

export const PageHead = ({ title, text, children }) => (
    <header className="page-head"><div><h1>{title}</h1>{text && <p className="muted">{text}</p>}</div>{children}</header>
);
export const Pill = ({ v, children }) => <span className={`pill s-${v}`}>{children || v}</span>;

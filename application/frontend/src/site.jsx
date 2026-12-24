import { motion } from "framer-motion";

export const ease = [0.22, 1, 0.36, 1];

export function Reveal({ children, delay = 0, as = "div", ...rest }) {
    const Tag = motion[as];
    return <Tag initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-70px" }} transition={{ duration: 0.65, delay, ease }} {...rest}>{children}</Tag>;
}

export function Brand() {
    return (
        <a className="brand" href="/" aria-label="AK home">
            <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 17.5 12 5l7 12.5M8.2 12h7.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>AK
        </a>
    );
}

export function SiteHeader({ current }) {
    return (
        <header className="site-header">
            <Brand />
            <nav className="nav" aria-label="Main navigation">
                {[["Home", "/"], ["Services", "/services.html"], ["Login", "/login.html"]].map(([label, href]) => <a key={label} href={href} aria-current={current === label ? "page" : undefined}>{label}</a>)}
                <a className="nav-cta" href="/login.html?mode=signup">Create account</a>
            </nav>
        </header>
    );
}

export function SiteFooter() {
    return (
        <footer className="site-footer">
            <div className="footer-inner"><p>© {new Date().getFullYear()} AK. Learn, grow, and take your next step.</p><a href="/services.html#privacy-policy">Privacy</a></div>
        </footer>
    );
}

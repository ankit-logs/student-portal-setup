import { createRoot } from "react-dom/client";
import { MotionConfig, motion } from "framer-motion";
import { Reveal, SiteFooter, SiteHeader, ease } from "./site.jsx";
import "./styles.css";

const SERVICES = [
    ["Course registration", "Create an account, log in, then register for a course inside your portal.", "register", "/login.html?mode=signup", true],
    ["Timetable", "See your weekly classes the moment they are published.", "timetable", "/login.html"],
    ["Library", "Search the catalogue, borrow books and track due dates.", "library", "/login.html"],
    ["Results and fees", "Check your marks and your fee statement in one place.", "results", "/login.html"],
    ["Announcements", "News from the student office, for everyone or just your course.", "announce", "/login.html"],
    ["Help and support", "Send a request and read the reply from our team.", "support", "/login.html"]
];

function Services() {
    return (
        <MotionConfig reducedMotion="user">
            <SiteHeader current="Services" />
            <main>
                <section className="svc-hero" aria-labelledby="svc-title">
                    <motion.h1 id="svc-title" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}>Everything you need, in one place.</motion.h1>
                    <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.12, ease }}>Create an account and log in to register for a course and use your student portal.</motion.p>
                </section>
                <section className="band" style={{ paddingTop: 24 }}>
                    <div className="feat-grid svc-grid">
                        {SERVICES.map(([title, text, img, href, primary], i) => (
                            <Reveal as="a" key={title} delay={i * 0.07} className={`feat ${primary ? "primary" : ""}`} href={href}>
                                <img src={`/images/${img}.svg`} alt="" /><h3>{title}</h3><p>{text}</p>
                            </Reveal>
                        ))}
                    </div>
                </section>
                <section className="band" id="privacy-policy" aria-labelledby="privacy-title" style={{ paddingTop: 0 }}>
                    <Reveal as="h2" id="privacy-title">Privacy</Reveal>
                    <Reveal as="p" className="lede" delay={0.08}>Your information is used only to run your student account and to process your course registrations.</Reveal>
                </section>
                <section className="cta-band"><div className="band"><Reveal as="h2">Ready to start?</Reveal><Reveal delay={0.1}><a className="button" href="/login.html?mode=signup">Create your account</a></Reveal></div></section>
            </main>
            <SiteFooter />
        </MotionConfig>
    );
}

createRoot(document.getElementById("root")).render(<Services />);

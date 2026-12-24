import { createRoot } from "react-dom/client";
import { MotionConfig, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Reveal, SiteFooter } from "./site.jsx";
import "./styles.css";

const ease = [0.22, 1, 0.36, 1];
const SIGNUP = "/login.html?mode=signup";
const COURSES = [
    ["Business Administration", "Management, finance and how organisations run."],
    ["Computer Science", "Programming, data and the systems behind software."],
    ["Engineering", "Design, build and test real-world solutions."],
    ["Health Sciences", "The science behind care and wellbeing."],
    ["Arts and Humanities", "Language, culture, history and ideas."]
];
const FEATURES = [
    ["Timetable", "See your weekly classes at a glance.", "timetable"], ["Library", "Search, borrow and return books.", "library"],
    ["Results and fees", "Check your marks and your fee statement.", "results"], ["Help and support", "Ask the student office and read the reply.", "support"]
];
const STEPS = [
    ["Create an account", "Sign up with your name, email and a password, then log in."],
    ["Register for a course", "Inside your portal, choose a course and say what you have studied so far."],
    ["We get in touch", "Our team contacts you by email or phone about your registration."]
];

function Tile({ n, src, alt, depth, mx, my, i }) {
    const x = useTransform(mx, [-0.5, 0.5], [-depth, depth]);
    const y = useTransform(my, [-0.5, 0.5], [-depth, depth]);
    return (
        <motion.div className={`tile t${n}`} style={{ x, y }} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.3 + i * 0.12, ease }}>
            <motion.img src={src} alt={alt} animate={{ y: [0, -9, 0] }} transition={{ duration: 6 + i * 1.3, repeat: Infinity, ease: "easeInOut" }} />
        </motion.div>
    );
}

function Home() {
    const mx = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
    const my = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
    const onMove = (e) => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5); };
    const headline = "Pick a course. We handle the rest.".split(" ");
    const names = COURSES.map((c) => c[0]);
    const ticker = [...names, "Other subjects"];

    return (
        <MotionConfig reducedMotion="user">
            <div className="home-hero" onMouseMove={onMove}>
                <div className="orb o1" /><div className="orb o2" />
                <header className="site-header">
                    <a className="brand" href="/" aria-label="AK home">
                        <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 17.5 12 5l7 12.5M8.2 12h7.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>AK
                    </a>
                    <nav className="nav" aria-label="Main navigation">
                        <a href="#courses">Courses</a><a href="/services.html">Services</a><a href="/login.html">Login</a>
                        <a className="nav-cta" href={SIGNUP}>Create account</a>
                    </nav>
                </header>
                <section className="hero-grid" aria-labelledby="hero-title">
                    <div>
                        <h1 id="hero-title">{headline.map((w, i) => (
                            <span className="word" key={i}><motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.75, delay: 0.1 + i * 0.08, ease }}>{w}&nbsp;</motion.span></span>
                        ))}</h1>
                        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.6 }}>Create an account, log in and register for a course. Your portal then shows your timetable, library, results and fees.</motion.p>
                        <motion.div className="hero-actions" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.6 }}>
                            <motion.a className="button" href={SIGNUP} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}>Create your account</motion.a>
                            <motion.a className="button-ghost" href="/login.html" whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}>Login</motion.a>
                        </motion.div>
                    </div>
                    <div className="mosaic">
                        <Tile n={1} i={0} depth={18} mx={mx} my={my} src="/images/campus.jpg" alt="Library shelves stretching down an aisle" />
                        <Tile n={2} i={1} depth={30} mx={mx} my={my} src="/images/classroom.jpg" alt="Students gathered in a hall for an event" />
                        <Tile n={3} i={2} depth={10} mx={mx} my={my} src="/images/library.jpg" alt="Students laughing together on a wall outdoors" />
                    </div>
                </section>
            </div>

            <div className="ticker" aria-hidden="true">
                <div className="ticker-track">
                    {[0, 1].map((k) => <div className="ticker-set" key={k}>{ticker.map((t) => <span key={t}>{t} <b>✦</b></span>)}</div>)}
                </div>
            </div>

            <main>
                <section className="band" id="courses" aria-labelledby="courses-title">
                    <Reveal as="h2" id="courses-title">Courses you can register for</Reveal>
                    <Reveal as="p" className="lede" delay={0.08}>Choose one inside your portal after you log in. You can register for more than one course.</Reveal>
                    <ul className="course-list">
                        {COURSES.map(([name, text], i) => (
                            <Reveal as="li" key={name} delay={i * 0.06}><a href="/login.html"><strong>{name}</strong><span>{text}</span></a></Reveal>
                        ))}
                    </ul>
                </section>

                <section className="tint">
                    <div className="band" aria-labelledby="steps-title">
                        <Reveal as="h2" id="steps-title">From interest to first class</Reveal>
                        <Reveal as="p" className="lede" delay={0.08}>Three short steps.</Reveal>
                        <ol className="steps">
                            {STEPS.map(([title, text], i) => <Reveal as="li" key={title} delay={i * 0.12}><h3>{title}</h3><p>{text}</p></Reveal>)}
                        </ol>
                    </div>
                </section>

                <section className="band" aria-labelledby="portal-title">
                    <Reveal as="h2" id="portal-title">Your student portal</Reveal>
                    <Reveal as="p" className="lede" delay={0.08}>Everything you need after you register, behind one login.</Reveal>
                    <div className="feat-grid">
                        {FEATURES.map(([title, text, img], i) => (
                            <Reveal key={title} delay={i * 0.08} className="feat"><img src={`/images/${img}.svg`} alt="" /><h3>{title}</h3><p>{text}</p></Reveal>
                        ))}
                    </div>
                </section>

                <section className="cta-band">
                    <div className="band">
                        <Reveal as="h2">Ready to start?</Reveal>
                        <Reveal delay={0.1}><a className="button" href={SIGNUP}>Create your account</a></Reveal>
                    </div>
                </section>
            </main>

            <SiteFooter />
        </MotionConfig>
    );
}

createRoot(document.getElementById("root")).render(<Home />);

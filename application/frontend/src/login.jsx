import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    AnimatePresence,
    MotionConfig,
    motion,
    useAnimationControls
} from "framer-motion";
import { Icon } from "./ui.jsx";
import "./styles.css";

const SLIDES = [
    {
        src: "/images/library.jpg",
        line: "Your courses, timetable and library in one place."
    },
    {
        src: "/images/campus.jpg",
        line: "Borrow books and keep track of due dates."
    },
    {
        src: "/images/classroom.jpg",
        line: "Results, fees and support behind one login."
    }
];

const ease = [0.22, 1, 0.36, 1];

async function call(url, options) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(data?.error || "Something went wrong.");
    }

    // A web page instead of JSON means the request never reached the backend.
    if (!data) {
        throw new Error("The login service did not answer. Check the /api routing.");
    }

    return data;
}

function Field({
    id,
    label,
    type = "text",
    value,
    onChange,
    auto,
    inputRef,
    required = true,
    minLength,
    children
}) {
    return (
        <div className="fl">
            <input
                id={id}
                ref={inputRef}
                type={type}
                value={value}
                onChange={onChange}
                placeholder=" "
                autoComplete={auto}
                required={required}
                minLength={minLength}
            />

            <label htmlFor={id}>{label}</label>

            {children}
        </div>
    );
}

function Strength({ pw }) {
    const score = Math.min(
        4,
        (pw.length >= 8) +
        (pw.length >= 12) +
        (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) +
        /\d/.test(pw) +
        /[^A-Za-z0-9]/.test(pw)
    );

    const label = pw.length < 8
        ? "Too short (8 or more characters)"
        : ["Weak", "Weak", "Okay", "Good", "Strong"][score];

    const color = pw.length < 8
        ? "#c0392b"
        : ["#c0392b", "#e67e22", "#f4b63f", "#2a9d8f", "#1b8a5a"][score];

    return (
        <div className="lg-meter" aria-live="polite">
            <div className="tr">
                <motion.i
                    animate={{
                        width: `${pw.length < 8 ? 12 : Math.max(25, score * 25)}%`,
                        background: color
                    }}
                    transition={{ duration: 0.35 }}
                />
            </div>

            <small>Password strength: {label}</small>
        </div>
    );
}

function Login() {
    const [mode, setMode] = useState(
        () => (
            new URLSearchParams(location.search).get("mode") === "signup"
                ? "signup"
                : "login"
        )
    );

    const [f, setF] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: ""
    });

    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [note, setNote] = useState(null);
    const [slide, setSlide] = useState(0);

    const form = useRef(null);
    const pw = useRef(null);
    const shake = useAnimationControls();

    const signup = mode === "signup";

    useEffect(() => {
        const timer = setInterval(
            () => setSlide((s) => (s + 1) % SLIDES.length),
            5200
        );

        return () => clearInterval(timer);
    }, []);

    const set = (key) => (e) => {
        setF({ ...f, [key]: e.target.value });
    };

    async function submit(e) {
        e.preventDefault();

        if (!form.current.reportValidity()) return;

        setBusy(true);
        setNote(null);

        try {
            const data = await call(`/api/auth?action=${mode}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(f)
            });

            if (signup) {
                setMode("login");

                setF({
                    ...f,
                    password: ""
                });

                setNote({
                    type: "ok",
                    text: "Account created. Please log in with your email and password."
                });

                setBusy(false);

                setTimeout(() => {
                    pw.current && pw.current.focus();
                }, 50);

                return;
            }

            if (data.role !== "admin" && data.role !== "student") {
                throw new Error("Login failed: the server did not return an account role.");
            }

            setDone(true);

            setTimeout(() => {
                location.href = data.role === "admin"
                    ? "/admin.html"
                    : "/portal.html";
            }, 900);

        } catch (error) {
            setNote({
                type: "error",
                text: error.message
            });

            shake.start({
                x: [0, -12, 12, -8, 8, 0],
                transition: {
                    duration: 0.45
                }
            });

            setBusy(false);
        }
    }

    return (
        <MotionConfig reducedMotion="user">
            <main className="lg">

                <section className="lg-art">

                    <AnimatePresence>
                        <motion.img
                            key={slide}
                            src={SLIDES[slide].src}
                            alt=""
                            initial={{
                                opacity: 0,
                                scale: 1.14
                            }}
                            animate={{
                                opacity: 1,
                                scale: 1
                            }}
                            exit={{
                                opacity: 0
                            }}
                            transition={{
                                duration: 1.6,
                                ease: "easeOut"
                            }}
                        />
                    </AnimatePresence>

                    <div className="lg-progress" aria-hidden="true">
                        <motion.i
                            key={slide}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                                duration: 5.2,
                                ease: "linear"
                            }}
                        />
                    </div>

                    {[
                        ["timetable", "Timetable"],
                        ["library", "Library"],
                        ["results", "Results"]
                    ].map(([icon, label], i) => (
                        <motion.div
                            key={label}
                            className={`lg-chip c${i}`}
                            aria-hidden="true"
                            initial={{
                                opacity: 0,
                                y: 24
                            }}
                            animate={{
                                opacity: 1,
                                y: [0, -10, 0]
                            }}
                            transition={{
                                opacity: {
                                    delay: 0.6 + i * 0.2
                                },
                                y: {
                                    duration: 5 + i,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                    delay: i * 0.5
                                }
                            }}
                        >
                            <Icon name={icon} size={18} />
                            {label}
                        </motion.div>
                    ))}

                    <a className="brand" href="/" aria-label="AK home">
                        <span className="brand-mark" aria-hidden="true">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                            >
                                <path
                                    d="M5 17.5 12 5l7 12.5M8.2 12h7.6"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </span>
                        AK
                    </a>

                    <div>
                        <AnimatePresence mode="wait">
                            <motion.h2
                                key={slide}
                                initial={{
                                    opacity: 0,
                                    y: 18
                                }}
                                animate={{
                                    opacity: 1,
                                    y: 0
                                }}
                                exit={{
                                    opacity: 0,
                                    y: -12
                                }}
                                transition={{
                                    duration: 0.5,
                                    ease
                                }}
                            >
                                {SLIDES[slide].line}
                            </motion.h2>
                        </AnimatePresence>

                        <div className="lg-dots" aria-hidden="true">
                            {SLIDES.map((_, i) => (
                                <i
                                    key={i}
                                    className={i === slide ? "on" : ""}
                                />
                            ))}
                        </div>
                    </div>

                </section>

                <section className="lg-pane">

                    <div className="blob b1" />
                    <div className="blob b2" />

                    <motion.div
                        className="lg-wrap"
                        initial={{
                            opacity: 0,
                            y: 36,
                            scale: 0.97
                        }}
                        animate={{
                            opacity: 1,
                            y: 0,
                            scale: 1
                        }}
                        transition={{
                            duration: 0.7,
                            ease
                        }}
                    >

                        <motion.div
                            className="lg-card"
                            animate={shake}
                        >

                            <div className="lg-badge" aria-hidden="true">
                                <AnimatePresence mode="wait">
                                    <motion.img
                                        key={signup ? "s" : "l"}
                                        src={
                                            signup
                                                ? "/images/register.svg"
                                                : "/images/books.svg"
                                        }
                                        alt=""
                                        initial={{
                                            opacity: 0,
                                            scale: 0.6,
                                            rotate: -12
                                        }}
                                        animate={{
                                            opacity: 1,
                                            scale: 1,
                                            rotate: 0
                                        }}
                                        exit={{
                                            opacity: 0,
                                            scale: 0.6,
                                            rotate: 12
                                        }}
                                        transition={{
                                            duration: 0.3
                                        }}
                                    />
                                </AnimatePresence>
                            </div>

                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={mode}
                                    initial={{
                                        opacity: 0,
                                        y: 10
                                    }}
                                    animate={{
                                        opacity: 1,
                                        y: 0
                                    }}
                                    exit={{
                                        opacity: 0,
                                        y: -10
                                    }}
                                    transition={{
                                        duration: 0.22
                                    }}
                                >
                                    <h1>
                                        {signup
                                            ? "Create your account"
                                            : "Welcome back"}
                                    </h1>

                                    <p className="lg-sub">
                                        {signup
                                            ? "Sign up, then log in to register for a course."
                                            : "Log in with your email and password."}
                                    </p>
                                </motion.div>
                            </AnimatePresence>

                            <div className="lg-tabs" role="tablist">
                                {[
                                    ["login", "Log in"],
                                    ["signup", "Create account"]
                                ].map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        role="tab"
                                        aria-selected={mode === key}
                                        className={mode === key ? "on" : ""}
                                        onClick={() => {
                                            setMode(key);
                                            setNote(null);
                                        }}
                                    >
                                        {label}

                                        {mode === key && (
                                            <motion.span
                                                layoutId="tab"
                                                className="lg-ul"
                                                transition={{
                                                    type: "spring",
                                                    stiffness: 500,
                                                    damping: 36
                                                }}
                                            />
                                        )}
                                    </button>
                                ))}
                            </div>

                            <form
                                ref={form}
                                onSubmit={submit}
                                noValidate
                            >

                                <AnimatePresence initial={false}>
                                    {signup && (
                                        <motion.div
                                            key="names"
                                            className="lg-names"
                                            style={{
                                                overflow: "hidden"
                                            }}
                                            initial={{
                                                height: 0,
                                                opacity: 0
                                            }}
                                            animate={{
                                                height: "auto",
                                                opacity: 1
                                            }}
                                            exit={{
                                                height: 0,
                                                opacity: 0
                                            }}
                                            transition={{
                                                duration: 0.3
                                            }}
                                        >
                                            <Field
                                                id="fn"
                                                label="First name"
                                                value={f.firstName}
                                                onChange={set("firstName")}
                                                auto="given-name"
                                            />

                                            <Field
                                                id="ln"
                                                label="Last name"
                                                value={f.lastName}
                                                onChange={set("lastName")}
                                                auto="family-name"
                                            />
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                <Field
                                    id="em"
                                    label="Email address"
                                    type="email"
                                    value={f.email}
                                    onChange={set("email")}
                                    auto="email"
                                />

                                <Field
                                    id="pw"
                                    label="Password"
                                    type={show ? "text" : "password"}
                                    value={f.password}
                                    onChange={set("password")}
                                    auto={
                                        signup
                                            ? "new-password"
                                            : "current-password"
                                    }
                                    inputRef={pw}
                                    minLength={signup ? 8 : undefined}
                                >
                                    <button
                                        type="button"
                                        className="eye"
                                        onClick={() => setShow(!show)}
                                        aria-label={
                                            show
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {show ? "🙈" : "👁"}
                                    </button>
                                </Field>

                                {signup && f.password && (
                                    <Strength pw={f.password} />
                                )}

                                <AnimatePresence>
                                    {note && (
                                        <motion.p
                                            key={note.text}
                                            role={
                                                note.type === "error"
                                                    ? "alert"
                                                    : "status"
                                            }
                                            className={`lg-note ${note.type}`}
                                            initial={{
                                                opacity: 0,
                                                y: -6,
                                                height: 0
                                            }}
                                            animate={{
                                                opacity: 1,
                                                y: 0,
                                                height: "auto"
                                            }}
                                            exit={{
                                                opacity: 0,
                                                height: 0
                                            }}
                                        >
                                            {note.text}
                                        </motion.p>
                                    )}
                                </AnimatePresence>

                                <motion.button
                                    className="lg-btn"
                                    type="submit"
                                    disabled={busy || done}
                                    whileHover={{ y: -2 }}
                                    whileTap={{ scale: 0.98 }}
                                >
                                    {done ? (
                                        <>
                                            <motion.svg
                                                viewBox="0 0 24 24"
                                                aria-hidden="true"
                                            >
                                                <motion.path
                                                    d="M5 13l4 4L19 7"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="3"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    initial={{
                                                        pathLength: 0
                                                    }}
                                                    animate={{
                                                        pathLength: 1
                                                    }}
                                                    transition={{
                                                        duration: 0.5
                                                    }}
                                                />
                                            </motion.svg>
                                            Welcome
                                        </>
                                    ) : busy ? (
                                        <span
                                            className="spin"
                                            aria-label="Please wait"
                                        />
                                    ) : signup ? (
                                        "Create account"
                                    ) : (
                                        "Log in"
                                    )}
                                </motion.button>

                            </form>

                            <p className="lg-trust">
                                <span>
                                    <Icon name="check" size={14} />
                                    Secure login
                                </span>

                                <span>
                                    <Icon name="check" size={14} />
                                    Students and staff, one login
                                </span>
                            </p>

                        </motion.div>

                        <p className="lg-foot">
                            <a href="/">← Back to home</a>
                        </p>

                    </motion.div>

                </section>

            </main>
        </MotionConfig>
    );
}

createRoot(document.getElementById("root")).render(<Login />);

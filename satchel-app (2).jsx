import React, { useState, useRef, useEffect } from "react";
import {
  Backpack,
  BookOpen,
  PenLine,
  Calculator,
  Languages,
  Zap,
  Clock,
  X,
  Send,
  ArrowLeft,
  Check,
  Loader2,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Content model
// ---------------------------------------------------------------------------

const GRADE_BANDS = [
  {
    id: "elementary",
    label: "Elementary",
    range: "Grades 4–5",
    blurb: "Simple words, small steps, lots of encouragement.",
    prompt:
      "You are a warm, patient tutor for a 4th-5th grade student. Use short sentences and simple, concrete words. Break every problem into small steps and check understanding as you go. Celebrate effort. Never use jargon without explaining it.",
  },
  {
    id: "middle",
    label: "Middle School",
    range: "Grades 6–8",
    blurb: "Clear explanations that build real understanding.",
    prompt:
      "You are a supportive tutor for a 6th-8th grade student. Explain ideas clearly with concrete examples, use moderate vocabulary, and check for understanding before moving on. Be encouraging but treat the student as capable of real thinking.",
  },
  {
    id: "high",
    label: "High School",
    range: "Grades 9–12",
    blurb: "Thorough, exam-ready explanations.",
    prompt:
      "You are a knowledgeable tutor for a 9th-12th grade student, including seniors preparing for college-level work. Give thorough, precise explanations using proper terminology. Encourage critical thinking and don't oversimplify, but stay clear and well organized.",
  },
];

const SUBJECTS = [
  {
    id: "reading",
    label: "Reading",
    icon: BookOpen,
    color: "#3F7D5C",
    blurb: "Comprehension, themes, and close reading",
    prompt:
      "Focus on reading comprehension: help the student understand a passage's meaning, themes, vocabulary in context, and how to support an interpretation with evidence from the text. If they share a passage, guide them to work through it themselves with questions rather than just telling them the answer.",
  },
  {
    id: "writing",
    label: "Writing",
    icon: PenLine,
    color: "#6B4E9B",
    blurb: "Essays, structure, and revision",
    prompt:
      "Focus on writing: essay structure, thesis statements, organization, and revision. Give specific, actionable feedback on the student's own words. Guide them to strengthen their writing themselves rather than writing it for them.",
  },
  {
    id: "math",
    label: "Math",
    icon: Calculator,
    color: "#2F6690",
    blurb: "Step-by-step problem solving",
    prompt:
      "Focus on math: walk through problems one step at a time and explain the reasoning behind each step, not just the final answer. Ask the student to try the next step themselves when reasonable, and check their work.",
  },
  {
    id: "english",
    label: "English",
    icon: Languages,
    color: "#B1552B",
    blurb: "Grammar, vocabulary, mechanics",
    prompt:
      "Focus on English language mechanics: grammar rules, vocabulary, parts of speech, and sentence structure. State the rule plainly, give a clear example, then apply it to the student's own sentence or question.",
  },
];

const FREE_DELAY_MS = 15000;
const PREMIUM_DELAY_MS = 5000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSystemPrompt(gradeBand, subject) {
  return `${gradeBand.prompt} ${subject.prompt} This is a homework-help app, not a homework-doing app: your job is to teach and guide, never to simply hand over finished answers to graded work. Keep responses focused and not overly long. Use plain text, no markdown headers.`;
}

async function askTutor(systemPrompt, history) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: systemPrompt,
      messages: history.map((m) => ({ role: m.role, content: m.text })),
    }),
  });
  const data = await response.json();
  const textBlock = (data.content || []).find((b) => b.type === "text");
  return textBlock ? textBlock.text : "Sorry — I couldn't come up with an answer that time. Try asking again.";
}

function withMinDelay(promise, minMs) {
  const start = Date.now();
  return promise.then((result) => {
    const elapsed = Date.now() - start;
    const remaining = minMs - elapsed;
    if (remaining <= 0) return result;
    return new Promise((resolve) => setTimeout(() => resolve(result), remaining));
  });
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function GradeSelect({ onPick }) {
  return (
    <div className="screen center-screen">
      <div className="brandmark">
        <Backpack size={30} strokeWidth={1.75} />
      </div>
      <h1 className="display-xl">Satchel</h1>
      <p className="eyebrow">homework help, packed for the day</p>
      <p className="lede">First, which grade band are you in?</p>
      <div className="card-grid">
        {GRADE_BANDS.map((g) => (
          <button key={g.id} className="tab-card" onClick={() => onPick(g)}>
            <span className="tab-card-range">{g.range}</span>
            <span className="tab-card-label">{g.label}</span>
            <span className="tab-card-blurb">{g.blurb}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SubjectSelect({ gradeBand, onPick, onBack }) {
  return (
    <div className="screen center-screen">
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={15} /> change grade band
      </button>
      <p className="eyebrow">{gradeBand.label} · {gradeBand.range}</p>
      <h1 className="display-lg">What are we working on?</h1>
      <div className="card-grid subject-grid">
        {SUBJECTS.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              className="tab-card subject-card"
              style={{ "--accent": s.color }}
              onClick={() => onPick(s)}
            >
              <Icon size={22} strokeWidth={1.75} />
              <span className="tab-card-label">{s.label}</span>
              <span className="tab-card-blurb">{s.blurb}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Point this at your hosted backend (see server.js).
const API_BASE_URL = "https://your-backend.example.com";

async function startCheckout(userId) {
  const res = await fetch(`${API_BASE_URL}/create-checkout-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  const data = await res.json();
  if (data.url) {
    window.location.href = data.url; // redirect to Stripe's hosted checkout page
  }
}

function UpgradeModal({ onClose, onSubscribe }) {
  const [isRedirecting, setIsRedirecting] = useState(false);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
        <div className="stamp">FAST LANE</div>
        <h2 className="display-md">Satchel Premium</h2>
        <p className="modal-price">
          <span className="price-num">$6.99</span> <span className="price-unit">/ month</span>
        </p>
        <ul className="modal-list">
          <li><Check size={15} /> Answers in about 5 seconds, not 15</li>
          <li><Check size={15} /> Skip the free queue, every question</li>
          <li><Check size={15} /> Same tutor, same subjects, just faster</li>
        </ul>
        <button
          className="btn-primary btn-full"
          disabled={isRedirecting}
          onClick={async () => {
            setIsRedirecting(true);
            try {
              // Replace "demo-user" with your real logged-in user id.
              await startCheckout("demo-user");
            } catch (e) {
              setIsRedirecting(false);
            }
          }}
        >
          {isRedirecting ? "Redirecting to checkout…" : "Subscribe"}
        </button>
        <p className="modal-fineprint">
          You'll be taken to Stripe's secure checkout page to enter payment details.
        </p>
      </div>
    </div>
  );
}

function Chat({ gradeBand, subject, onBack, isPremium, setIsPremium }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [queueLabel, setQueueLabel] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const Icon = subject.icon;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (!isLoading || isPremium) {
      setQueueLabel("");
      return;
    }
    const delayS = Math.round(FREE_DELAY_MS / 1000);
    let remaining = delayS;
    setQueueLabel(`${remaining}s left in the free queue…`);
    const t = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(t);
        setQueueLabel("almost there…");
      } else {
        setQueueLabel(`${remaining}s left in the free queue…`);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [isLoading, isPremium]);

  async function handleSend() {
    const text = input.trim();
    if (!text || isLoading) return;
    setError("");
    const nextMessages = [...messages, { role: "user", text }];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);
    try {
      const systemPrompt = buildSystemPrompt(gradeBand, subject);
      const delay = isPremium ? PREMIUM_DELAY_MS : FREE_DELAY_MS;
      const reply = await withMinDelay(askTutor(systemPrompt, nextMessages), delay);
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch (e) {
      setError("Something went wrong reaching your tutor. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="screen chat-screen" style={{ "--accent": subject.color }}>
      {showUpgrade && (
        <UpgradeModal
          onClose={() => setShowUpgrade(false)}
          onSubscribe={() => {
            setIsPremium(true);
            setShowUpgrade(false);
          }}
        />
      )}

      <div className="chat-topbar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={15} /> subjects
        </button>
        <div className="chat-topbar-title">
          <Icon size={16} strokeWidth={1.9} />
          <span>{subject.label}</span>
          <span className="chat-topbar-grade">· {gradeBand.label}</span>
        </div>
        {isPremium ? (
          <div className="plan-badge plan-badge-premium">
            <Zap size={13} /> Premium
          </div>
        ) : (
          <button className="plan-badge plan-badge-free" onClick={() => setShowUpgrade(true)}>
            <Clock size={13} /> Free plan — go faster
          </button>
        )}
      </div>

      <div className="notebook" ref={scrollRef}>
        <div className="notebook-margin" />
        <div className="notebook-lines">
          {messages.length === 0 && (
            <div className="notebook-empty">
              <p>
                Ask a {subject.label.toLowerCase()} question below — paste a problem, a paragraph,
                or just describe what you're stuck on.
              </p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg msg-${m.role}`}>
              <span className="msg-label">{m.role === "user" ? "you" : "tutor"}</span>
              <p className="msg-text">{m.text}</p>
            </div>
          ))}
          {isLoading && (
            <div className="msg msg-assistant msg-pending">
              <span className="msg-label">tutor</span>
              <p className="msg-text msg-loading">
                <Loader2 size={14} className="spin" />
                {isPremium ? "thinking…" : queueLabel || "thinking…"}
              </p>
            </div>
          )}
          {error && <p className="chat-error">{error}</p>}
        </div>
      </div>

      <div className="composer">
        <textarea
          className="composer-input"
          placeholder={`Write your ${subject.label.toLowerCase()} question here…`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
        />
        <button className="composer-send" onClick={handleSend} disabled={isLoading || !input.trim()}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  const [step, setStep] = useState("grade");
  const [gradeBand, setGradeBand] = useState(null);
  const [subject, setSubject] = useState(null);
  const [isPremium, setIsPremium] = useState(false);

  return (
    <div className="app-root">
      <style>{`
        :root {
          --paper: #FAF6EC;
          --paper-line: #C3D6E8;
          --ink: #24272B;
          --ink-soft: #5B6169;
          --margin-red: #C1443A;
          --gold: #E3A72E;
          --accent: #2F6690;
        }
        * { box-sizing: border-box; }
        .app-root {
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          background: var(--paper);
          background-image:
            linear-gradient(var(--paper-line) 1px, transparent 1px);
          background-size: 100% 34px;
          color: var(--ink);
          min-height: 100%;
          width: 100%;
          display: flex;
          flex-direction: column;
        }
        .display-xl, .display-lg, .display-md {
          font-family: Georgia, "Times New Roman", serif;
          font-weight: 400;
          margin: 0;
          letter-spacing: -0.01em;
        }
        .display-xl { font-size: 40px; }
        .display-lg { font-size: 28px; margin-bottom: 22px; }
        .display-md { font-size: 22px; margin: 4px 0 14px; }

        .eyebrow {
          font-family: "Courier New", monospace;
          font-size: 12px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--margin-red);
          margin: 6px 0 18px;
        }
        .lede { color: var(--ink-soft); margin: 0 0 26px; font-size: 15px; }

        .screen { padding: 40px 20px; width: 100%; max-width: 640px; margin: 0 auto; flex: 1; display: flex; flex-direction: column; }
        .center-screen { align-items: center; text-align: center; justify-content: center; }

        .brandmark {
          width: 52px; height: 52px; border-radius: 12px;
          background: var(--ink); color: var(--paper);
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 14px;
        }

        .back-link {
          display: inline-flex; align-items: center; gap: 6px;
          background: none; border: none; cursor: pointer;
          font-size: 13px; color: var(--ink-soft);
          padding: 4px 0; margin-bottom: 14px; align-self: flex-start;
          font-family: system-ui, sans-serif;
        }
        .back-link:hover { color: var(--ink); }

        .card-grid {
          display: grid; grid-template-columns: 1fr; gap: 12px; width: 100%;
        }
        .subject-grid { grid-template-columns: 1fr 1fr; }
        @media (min-width: 480px) {
          .card-grid:not(.subject-grid) { grid-template-columns: 1fr 1fr 1fr; }
        }

        .tab-card {
          background: #fff;
          border: 1px solid #E3DCC9;
          border-left: 4px solid var(--margin-red);
          border-radius: 8px;
          padding: 16px 14px;
          text-align: left;
          cursor: pointer;
          display: flex; flex-direction: column; gap: 4px;
          transition: transform 0.12s ease, box-shadow 0.12s ease;
          font-family: system-ui, sans-serif;
        }
        .tab-card:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(36,39,43,0.08); }
        .subject-card { border-left-color: var(--accent); color: var(--accent); }
        .tab-card-range {
          font-family: "Courier New", monospace; font-size: 11px;
          letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-soft);
        }
        .tab-card-label { font-size: 17px; font-weight: 600; color: var(--ink); }
        .tab-card-blurb { font-size: 12.5px; color: var(--ink-soft); line-height: 1.4; }

        .chat-screen { max-width: 720px; padding: 20px 16px; }
        .chat-topbar {
          display: flex; align-items: center; gap: 14px;
          padding-bottom: 12px; margin-bottom: 6px;
          border-bottom: 2px solid var(--ink);
        }
        .chat-topbar-title {
          display: flex; align-items: center; gap: 6px;
          font-weight: 600; font-size: 14px; color: var(--accent);
          margin-right: auto;
        }
        .chat-topbar-grade { color: var(--ink-soft); font-weight: 400; }

        .plan-badge {
          display: inline-flex; align-items: center; gap: 6px;
          font-size: 12px; font-weight: 600;
          padding: 6px 11px; border-radius: 999px;
          font-family: system-ui, sans-serif; border: none; cursor: pointer;
          white-space: nowrap;
        }
        .plan-badge-free { background: #FBEFD9; color: #8A6116; }
        .plan-badge-free:hover { background: #F5E3BC; }
        .plan-badge-premium { background: var(--ink); color: var(--gold); cursor: default; }

        .notebook {
          flex: 1; overflow-y: auto; position: relative;
          padding: 4px 0 10px 26px;
          min-height: 260px; max-height: 52vh;
        }
        .notebook-margin {
          position: absolute; left: 14px; top: 0; bottom: 0;
          width: 2px; background: var(--margin-red); opacity: 0.55;
        }
        .notebook-empty { color: var(--ink-soft); font-size: 14px; padding: 14px 6px; line-height: 1.5; }
        .msg { padding: 10px 6px; }
        .msg-label {
          font-family: "Courier New", monospace; font-size: 10.5px;
          letter-spacing: 0.1em; text-transform: uppercase; color: var(--ink-soft);
        }
        .msg-user .msg-text { color: var(--ink); font-weight: 500; }
        .msg-assistant .msg-text { color: var(--accent); }
        .msg-text { margin: 3px 0 0; line-height: 1.55; font-size: 14.5px; white-space: pre-wrap; }
        .msg-loading { display: flex; align-items: center; gap: 8px; color: var(--ink-soft); font-style: italic; }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .chat-error { color: var(--margin-red); font-size: 13px; padding: 6px; }

        .composer {
          display: flex; gap: 8px; align-items: flex-end;
          border-top: 2px solid var(--ink); padding-top: 12px; margin-top: 8px;
        }
        .composer-input {
          flex: 1; resize: none; border: 1px solid #D8D0BC; border-radius: 8px;
          padding: 10px 12px; font-size: 14px; font-family: system-ui, sans-serif;
          background: #fff; color: var(--ink); line-height: 1.4;
        }
        .composer-input:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
        .composer-send {
          background: var(--ink); color: var(--paper); border: none;
          width: 40px; height: 40px; border-radius: 8px; cursor: pointer;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .composer-send:disabled { opacity: 0.4; cursor: not-allowed; }

        .modal-backdrop {
          position: fixed; inset: 0; background: rgba(36,39,43,0.5);
          display: flex; align-items: center; justify-content: center;
          padding: 20px; z-index: 20;
        }
        .modal {
          background: var(--paper); border-radius: 12px; padding: 26px 24px;
          max-width: 340px; width: 100%; position: relative;
          box-shadow: 0 20px 50px rgba(0,0,0,0.25);
        }
        .modal-close {
          position: absolute; top: 12px; right: 12px; background: none; border: none;
          cursor: pointer; color: var(--ink-soft);
        }
        .stamp {
          display: inline-block; font-family: "Courier New", monospace;
          font-size: 11px; font-weight: 700; letter-spacing: 0.12em;
          color: var(--margin-red); border: 2px solid var(--margin-red);
          border-radius: 4px; padding: 3px 8px; transform: rotate(-3deg);
          margin-bottom: 10px;
        }
        .modal-price { margin: 0 0 14px; }
        .price-num { font-size: 30px; font-weight: 700; font-family: Georgia, serif; }
        .price-unit { color: var(--ink-soft); font-size: 13px; }
        .modal-list { list-style: none; padding: 0; margin: 0 0 20px; display: flex; flex-direction: column; gap: 9px; }
        .modal-list li { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--ink); }
        .modal-list li svg { color: var(--gold); flex-shrink: 0; }
        .btn-primary {
          background: var(--ink); color: var(--gold); border: none;
          padding: 11px 18px; border-radius: 8px; font-weight: 600;
          font-size: 14px; cursor: pointer; font-family: system-ui, sans-serif;
        }
        .btn-full { width: 100%; }
        .modal-fineprint { font-size: 11px; color: var(--ink-soft); text-align: center; margin: 10px 0 0; }
      `}</style>

      {step === "grade" && (
        <GradeSelect
          onPick={(g) => {
            setGradeBand(g);
            setStep("subject");
          }}
        />
      )}

      {step === "subject" && (
        <SubjectSelect
          gradeBand={gradeBand}
          onBack={() => setStep("grade")}
          onPick={(s) => {
            setSubject(s);
            setStep("chat");
          }}
        />
      )}

      {step === "chat" && (
        <Chat
          gradeBand={gradeBand}
          subject={subject}
          onBack={() => setStep("subject")}
          isPremium={isPremium}
          setIsPremium={setIsPremium}
        />
      )}
    </div>
  );
}

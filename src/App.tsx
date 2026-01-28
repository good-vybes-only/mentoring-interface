import { useEffect, useMemo, useState } from "react";
import "./styles.css";

const STUDENTS = [
  { id: "S1", name: "Aanya Rao", regNo: "24MBA001", classSection: "MBA-BA | A", trimester: "IV", mentor: "Dr. Sharma" },
  { id: "S2", name: "Rohit Nair", regNo: "24MBA014", classSection: "MBA-BA | A", trimester: "IV", mentor: "Prof. Seetha" },
  { id: "S3", name: "Meera Iyer", regNo: "24MBA027", classSection: "MBA-BA | B", trimester: "IV", mentor: "Ms. Nandini" },
  { id: "S4", name: "Karthik Menon", regNo: "24MBA039", classSection: "MBA-BA | B", trimester: "IV", mentor: "Mr. Prakash" },
  { id: "S5", name: "Sana Khan", regNo: "24MBA052", classSection: "MBA-BA | A", trimester: "IV", mentor: "Dr. Fernandes" },
];


const EVAL_PARAMS = [
  { id: "conceptual", label: "Conceptual understanding", hint: "Sound grasp of economic, technological, and business concepts discussed." },
  { id: "analytical", label: "Analytical thinking & application", hint: "Connects theory with real-world scenarios; analyzes/interprets trends." },
  { id: "participation", label: "Class participation & engagement", hint: "Participates, asks relevant questions, contributes meaningfully." },
  { id: "communication", label: "Communication skills", hint: "Clarity and confidence in presentations/peer discussions." },
  { id: "preparedness", label: "Preparedness & initiative", hint: "Prepared for sessions; initiative in exploring current affairs." },
  { id: "reflective", label: "Reflective practice", hint: "Introspects and documents learning/growth through reflections." },
  { id: "collaboration", label: "Collaboration & team dynamics", hint: "Constructive in teams; supports collaborative learning." },
];

const MENTOR_QS = [
  { id: "strength", q: "I noticed your strength in (one thing):" },
  { id: "improve", q: "In my view you can improve in:" },
  { id: "continue", q: "Keep continuing:" },
  { id: "discontinue", q: "What can be discontinued:" },
];

const STORAGE_KEY = "student_mentoring_performance_v1";

type StudentRecord = {
  evaluate: {
    locked: boolean;
    ratings: Record<string, number>;
    comments: Record<string, string>;
    lastSavedAt: number | null;
  };
  mentor: {
    locked: boolean;
    answers: Record<string, string>;
    lastSavedAt: number | null;
  };
};

function makeDefaultStudentRecord(): StudentRecord {
  const ratings: Record<string, number> = {};
  const comments: Record<string, string> = {};
  EVAL_PARAMS.forEach((p) => {
    ratings[p.id] = 0;
    comments[p.id] = "";
  });

  const answers: Record<string, string> = {};
  MENTOR_QS.forEach((q) => (answers[q.id] = ""));

  return {
    evaluate: { locked: false, ratings, comments, lastSavedAt: null },
    mentor: { locked: false, answers, lastSavedAt: null },
  };
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0].toUpperCase())
    .join("");
}

function formatSaved(ts: number | null) {
  if (!ts) return "";
  return new Date(ts).toLocaleString();
}

function StarRating({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (val: number) => void;
  disabled: boolean;
}) {
  return (
    <div className={`stars ${disabled ? "disabled" : ""}`} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star ${n <= value ? "filled" : ""}`}
          onClick={() => {
            if (disabled) return;
            onChange(n === value ? 0 : n);
          }}
          aria-label={`${n} star`}
          disabled={disabled}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const [studentIndex, setStudentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"none" | "left" | "right">("none");
  const [store, setStore] = useState<Record<string, StudentRecord>>({});

  const student = STUDENTS[studentIndex];

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      setStore(JSON.parse(raw) || {});
    } catch {
      setStore({});
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    setStore((prev) => {
      if (prev[student.id]) return prev;
      return { ...prev, [student.id]: makeDefaultStudentRecord() };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id]);

  const record = useMemo(() => store[student.id] ?? makeDefaultStudentRecord(), [store, student.id]);

  function goPrev() {
    setSlideDir("left");
    setStudentIndex((i) => (i - 1 + STUDENTS.length) % STUDENTS.length);
  }
  function goNext() {
    setSlideDir("right");
    setStudentIndex((i) => (i + 1) % STUDENTS.length);
  }

  useEffect(() => {
    if (slideDir === "none") return;
    const t = window.setTimeout(() => setSlideDir("none"), 200);
    return () => window.clearTimeout(t);
  }, [slideDir]);

  function setEvalRating(paramId: string, rating: number) {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        evaluate: {
          ...prev[student.id].evaluate,
          ratings: { ...prev[student.id].evaluate.ratings, [paramId]: rating },
        },
      },
    }));
  }

  function setEvalComment(paramId: string, text: string) {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        evaluate: {
          ...prev[student.id].evaluate,
          comments: { ...prev[student.id].evaluate.comments, [paramId]: text },
        },
      },
    }));
  }

  function saveEvaluate() {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        evaluate: { ...prev[student.id].evaluate, locked: true, lastSavedAt: Date.now() },
      },
    }));
  }

  function editEvaluate() {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        evaluate: { ...prev[student.id].evaluate, locked: false },
      },
    }));
  }

  function setMentorAnswer(qId: string, text: string) {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        mentor: {
          ...prev[student.id].mentor,
          answers: { ...prev[student.id].mentor.answers, [qId]: text },
        },
      },
    }));
  }

  function saveMentor() {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        mentor: { ...prev[student.id].mentor, locked: true, lastSavedAt: Date.now() },
      },
    }));
  }

  function editMentor() {
    setStore((prev) => ({
      ...prev,
      [student.id]: {
        ...prev[student.id],
        mentor: { ...prev[student.id].mentor, locked: false },
      },
    }));
  }

  return (
    <div className="app">
      <div className="container">
        <header className="topbar">
          <div className="topbarLeft">
            <h1>Student Mentoring Performance</h1>
            <p className="sub">Track student performance across trimesters</p>
          </div>
          <div className="logoSlot" aria-hidden="true">
            Logo
          </div>
        </header>

        <main className="stack">
          {/* Student Details */}
          <section className="card">
            <div className="cardHeader">
              <div className="cardTitleGroup">
                <h2>Student Details</h2>
                <span className="counterPill">
                  Student <b>{studentIndex + 1}</b> / {STUDENTS.length}
                </span>
              </div>
            </div>

            <div className={`license ${slideDir !== "none" ? `slide-${slideDir}` : ""}`}>
              <div className="licenseNav">
                <button className="iconBtn" onClick={goPrev} aria-label="Previous student" type="button">
                  ‹
                </button>
                <button className="iconBtn" onClick={goNext} aria-label="Next student" type="button">
                  ›
                </button>
              </div>

              <div className="licenseTop">
                <div className="avatar" aria-hidden="true">
                  {initials(student.name)}
                </div>

                <div className="licenseMeta">
                  <div className="licenseName">{student.name}</div>
                  <div className="licenseSmall">
                    <span><b>Reg No:</b> {student.regNo}</span>
                    <span><b>Class:</b> {student.classSection}</span>
                    <span><b>Trimester:</b> {student.trimester}</span>
                    <span><b>Mentor:</b> {student.mentor}</span>

                  </div>
                </div>
              </div>

              <div className="licenseBottom">
                <div className="licenseTag">Christ University (Demo)</div>
                <div className="licenseStamp">Verified</div>
              </div>
            </div>
          </section>


          {/* Evaluate (FULL WIDTH) */}
          <section className="card">
            <div className="cardHeader">
              <div className="cardTitleGroup">
                <h2>Evaluate</h2>
                <span className="hintPill">Rate 0–5 + add evidence</span>
              </div>

              <div className="actions">
                {record.evaluate.locked ? (
                  <button className="btn" onClick={editEvaluate}>
                    Edit
                  </button>
                ) : (
                  <button className="btn primary" onClick={saveEvaluate}>
                    Save
                  </button>
                )}
              </div>
            </div>

            {record.evaluate.lastSavedAt && (
              <div className="savedLine">
                Saved: <b>{formatSaved(record.evaluate.lastSavedAt)}</b>
              </div>
            )}

            {/* NOTE: no horizontal scroll; fixed rating width in CSS */}
            <div className="tableWrap" role="region" aria-label="Evaluation table">
              <table className="evalTable">
                <thead>
                  <tr>
                    <th className="colParam">Parameter</th>
                    <th className="colRating">Rating</th>
                    <th className="colComments">Comments (with evidence)</th>
                  </tr>
                </thead>

                <tbody>
                  {EVAL_PARAMS.map((p) => (
                    <tr key={p.id}>
                      <td data-label="Parameter">
                        <div className="paramTitle">{p.label}</div>
                        <div className="paramHint">{p.hint}</div>
                      </td>

                      <td data-label="Rating">
                        <StarRating
                          value={record.evaluate.ratings[p.id]}
                          onChange={(val) => setEvalRating(p.id, val)}
                          disabled={record.evaluate.locked}
                        />
                      </td>

                      <td data-label="Comments (with evidence)">
                        <textarea
                          className="textArea"
                          placeholder="Type evidence-based comment…"
                          value={record.evaluate.comments[p.id]}
                          onChange={(e) => setEvalComment(p.id, e.target.value)}
                          disabled={record.evaluate.locked}
                          rows={2}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lockNote">
              {record.evaluate.locked ? "Locked. Click Edit to update." : "Editable. Click Save to lock."}
            </div>
          </section>

          {/* Mentor Feedback (BELOW) — 2x2 grid on desktop */}
          <section className="card">
            <div className="cardHeader">
              <div className="cardTitleGroup">
                <h2>Mentor Feedback</h2>
                <span className="hintPill">Short, specific, actionable</span>
              </div>

              <div className="actions">
                {record.mentor.locked ? (
                  <button className="btn" onClick={editMentor}>
                    Edit
                  </button>
                ) : (
                  <button className="btn primary" onClick={saveMentor}>
                    Save
                  </button>
                )}
              </div>
            </div>

            {record.mentor.lastSavedAt && (
              <div className="savedLine">
                Saved: <b>{formatSaved(record.mentor.lastSavedAt)}</b>
              </div>
            )}

            <div className="mentorGrid mentorGrid2x2">
              {MENTOR_QS.map((q) => (
                <div key={q.id} className="mentorItem">
                  <div className="mentorQ">{q.q}</div>
                  <textarea
                    className="textArea"
                    placeholder="Type answer…"
                    value={record.mentor.answers[q.id]}
                    onChange={(e) => setMentorAnswer(q.id, e.target.value)}
                    disabled={record.mentor.locked}
                    rows={4}
                  />
                </div>
              ))}
            </div>

            <div className="lockNote">
              {record.mentor.locked ? "Locked. Click Edit to update." : "Editable. Click Save to lock."}
            </div>
          </section>

          <footer className="footer">Built in React + Vite • Demo • Stored locally in your browser</footer>
        </main>
      </div>
    </div>
  );
}

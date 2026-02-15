import { useEffect, useMemo, useState } from "react";
import "../styles.css";
import logo from "../assets/logo.png";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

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

type SyncState = "idle" | "saving" | "saved" | "failed";

function SyncLine({ sync }: { sync: { state: SyncState; at?: number; msg?: string } }) {
  return (
    <div className={`syncLine ${sync.state}`}>
      Cloud sync:{" "}
      {sync.state === "idle" && <span>—</span>}
      {sync.state === "saving" && <span>Saving…</span>}
      {sync.state === "saved" && <span>Saved ✅</span>}
      {sync.state === "failed" && <span>Failed ⚠️ {sync.msg ? `(${sync.msg})` : ""}</span>}
    </div>
  );
}

export default function MainApp() {
  const TRIMESTERS = ["I", "II", "III", "IV", "V", "VI"] as const;
  type Trimester = (typeof TRIMESTERS)[number];

  const navigate = useNavigate();

  const [mentorName, setMentorName] = useState<string>("");
  const [mentorId, setMentorId] = useState<string>("");

  const [selectedTrimester, setSelectedTrimester] = useState<Trimester>("IV");

  const [showLogoutToast, setShowLogoutToast] = useState(false);
  const [countdown, setCountdown] = useState(3);

  const [evalSync, setEvalSync] = useState<{ state: SyncState; at?: number; msg?: string }>({ state: "idle" });
  const [mentorSync, setMentorSync] = useState<{ state: SyncState; at?: number; msg?: string }>({ state: "idle" });

  const [studentIndex, setStudentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"none" | "left" | "right">("none");
  const [store, setStore] = useState<Record<string, StudentRecord>>({});

  const [pendingTransfers, setPendingTransfers] = useState(0);

  const student = STUDENTS[studentIndex];
  const record = useMemo(() => store[student.id] ?? makeDefaultStudentRecord(), [store, student.id]);

  // Keep selected trimester aligned to student default when switching student
  useEffect(() => {
    setSelectedTrimester((student.trimester as Trimester) || "IV");
  }, [student.id]);

  // Reset sync labels on student/trimester change
  useEffect(() => {
    setEvalSync({ state: "idle" });
    setMentorSync({ state: "idle" });
  }, [student.id, selectedTrimester]);

  const cumulativeStars = useMemo(() => {
    const ratings = record.evaluate.ratings || {};
    return Object.values(ratings).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }, [record.evaluate.ratings]);

  // Fetch logged-in identity
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const email = data.user?.email ?? "";
      setMentorName(email ? email.split("@")[0] : "Mentor");
      setMentorId(data.user?.id ?? "");
    });
  }, []);

  // Pending knowledge transfer count (banner)
  useEffect(() => {
    if (!mentorId) return;

    (async () => {
      const { count, error } = await supabase
        .from("knowledge_transfers")
        .select("id", { count: "exact", head: true })
        .eq("to_mentor", mentorId)
        .eq("status", "pending");

      if (error) {
        console.error("Pending transfer count error:", error.message);
        setPendingTransfers(0);
        return;
      }
      setPendingTransfers(count || 0);
    })();
  }, [mentorId]);

  // Load record from Supabase when mentorId + student + trimester ready
  useEffect(() => {
    if (!mentorId) return;

    (async () => {
      const dbRec = await loadRecordFromSupabase(student.id);
      setStore((prev) => ({
        ...prev,
        [student.id]: dbRec ?? makeDefaultStudentRecord(),
      }));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentorId, student.id, selectedTrimester]);

  async function loadRecordFromSupabase(studentId: string) {
    if (!mentorId) return null;

    const { data, error } = await supabase
      .from("mentoring_records")
      .select("data")
      .eq("mentor_id", mentorId)
      .eq("student_id", studentId)
      .eq("trimester", selectedTrimester)
      .maybeSingle();

    if (error) {
      console.error("Load error:", error.message);
      return null;
    }
    return (data?.data as StudentRecord) ?? null;
  }

  async function saveRecordToSupabase(studentId: string, recordToSave: StudentRecord) {
    if (!mentorId) return { ok: false, message: "Not logged in" };

    const { error } = await supabase
      .from("mentoring_records")
      .upsert(
        {
          mentor_id: mentorId,
          student_id: studentId,
          trimester: selectedTrimester,
          data: recordToSave,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "mentor_id,student_id,trimester" }
      );

    if (error) return { ok: false, message: error.message };
    return { ok: true };
  }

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

  async function saveEvaluate() {
    const updated: StudentRecord = {
      ...record,
      evaluate: { ...record.evaluate, locked: true, lastSavedAt: Date.now() },
    };

    setStore((prev) => ({ ...prev, [student.id]: updated }));

    setEvalSync({ state: "saving" });
    const res = await saveRecordToSupabase(student.id, updated);

    if (res.ok) setEvalSync({ state: "saved", at: Date.now() });
    else setEvalSync({ state: "failed", at: Date.now(), msg: res.message || "Save failed" });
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

  async function saveMentor() {
    const updated: StudentRecord = {
      ...record,
      mentor: { ...record.mentor, locked: true, lastSavedAt: Date.now() },
    };

    setStore((prev) => ({ ...prev, [student.id]: updated }));

    setMentorSync({ state: "saving" });
    const res = await saveRecordToSupabase(student.id, updated);

    if (res.ok) setMentorSync({ state: "saved", at: Date.now() });
    else setMentorSync({ state: "failed", at: Date.now(), msg: res.message || "Save failed" });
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

  async function handleLogout() {
    await supabase.auth.signOut();
    setShowLogoutToast(true);
  }

  useEffect(() => {
    if (!showLogoutToast) return;

    setCountdown(3);
    const interval = window.setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearInterval(interval);
  }, [showLogoutToast]);

  useEffect(() => {
    if (!showLogoutToast) return;
    if (countdown > 0) return;

    setShowLogoutToast(false);
    navigate("/login", { replace: true });
  }, [countdown, showLogoutToast, navigate]);

  return (
    <div className="app">
      <div className="container">
        <header className="topbar">
          <div className="topbarLeft">
            <h1>Student Mentoring Performance</h1>
            <p className="sub">Track student performance across trimesters</p>
          </div>

          <div className="topbarRight">
            <div className="welcomeStrip">
              <span className="welcomeText">
                Welcome : <b>{mentorName}</b>
              </span>
              <button type="button" className="logoutLink" onClick={handleLogout}>
                Log out
              </button>
            </div>

            <div className="logoSlot" aria-label="Logo">
              <img src={logo} alt="Mentoring Interface logo" className="logoImg" />
            </div>
          </div>
        </header>

        {pendingTransfers > 0 && (
          <div className="transferBanner">
            <div>
              You received <b>{pendingTransfers}</b> knowledge transfer{pendingTransfers > 1 ? "s" : ""}.
            </div>
            <button className="btn" type="button" onClick={() => navigate("/transfer")}>
              View
            </button>
          </div>
        )}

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

              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => navigate("/transfer", { state: { trimester: selectedTrimester } })}
                >
                  Transfer Knowledge
                </button>

                <label className="trimesterLabel">
                  Trimester
                  <select
                    className="trimesterSelect"
                    value={selectedTrimester}
                    onChange={(e) => setSelectedTrimester(e.target.value as Trimester)}
                  >
                    {TRIMESTERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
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
                    <span>
                      <b>Reg No:</b> {student.regNo}
                    </span>
                    <span>
                      <b>Class:</b> {student.classSection}
                    </span>
                    <span>
                      <b>Trimester:</b> {selectedTrimester}
                    </span>
                    <span>
                      <b>Mentor:</b> {student.mentor}
                    </span>
                  </div>
                </div>
              </div>

              <div className="licenseBottom">
                <div className="licenseTag">Christ University (Demo)</div>
                <div className="licenseStamp">Verified</div>
              </div>
            </div>
          </section>

          {/* Evaluate */}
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

            <SyncLine sync={evalSync} />

            {record.evaluate.lastSavedAt && (
              <div className="savedLine">
                Saved: <b>{formatSaved(record.evaluate.lastSavedAt)}</b>
              </div>
            )}

            <div className="tableWrap" role="region" aria-label="Evaluation table">
              <table className="evalTable">
                <thead>
                  <tr>
                    <th className="colParam">Parameter</th>
                    <th className="colRating">
                      Rating <span className="ratingTotal">({cumulativeStars}⭐)</span>
                    </th>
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

          {/* Mentor Feedback */}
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

            <SyncLine sync={mentorSync} />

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

        {showLogoutToast && (
          <div className="toastOverlay" role="status" aria-live="polite">
            <div className="toastCard">
              <div className="toastTitle">You have successfully logged out</div>
              <div className="toastSub">Redirecting to login in {countdown}…</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

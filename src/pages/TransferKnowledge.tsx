import { useEffect, useMemo, useState } from "react";
import "../styles.css";
import { supabase } from "../lib/supabaseClient";
import { useLocation, useNavigate } from "react-router-dom";

const STUDENTS = [
  { id: "S1", name: "Aanya Rao", regNo: "24MBA001", classSection: "MBA-BA | A", trimester: "IV" },
  { id: "S2", name: "Rohit Nair", regNo: "24MBA014", classSection: "MBA-BA | A", trimester: "IV" },
  { id: "S3", name: "Meera Iyer", regNo: "24MBA027", classSection: "MBA-BA | B", trimester: "IV" },
  { id: "S4", name: "Karthik Menon", regNo: "24MBA039", classSection: "MBA-BA | B", trimester: "IV" },
  { id: "S5", name: "Sana Khan", regNo: "24MBA052", classSection: "MBA-BA | A", trimester: "IV" },
];

const TRIMESTERS = ["I", "II", "III", "IV", "V", "VI"] as const;
type Trimester = typeof TRIMESTERS[number];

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

type ProfileRow = { id: string; display_name: string | null; email: string | null; is_active: boolean };

type TransferRow = {
  id: string;
  from_mentor: string;
  to_mentor: string;
  student_ids: string[];
  trimester: string;
  payload: Record<string, StudentRecord>;
  note: string | null;
  status: "pending" | "accepted" | "dismissed";
  created_at: string;
};

function nameFromProfile(p: ProfileRow) {
  return p.display_name || (p.email ? p.email.split("@")[0] : "Mentor");
}

export default function TransferKnowledge() {
  const nav = useNavigate();
  const loc = useLocation() as any;

  const [mentorId, setMentorId] = useState<string>("");
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [toMentorId, setToMentorId] = useState<string>("");
  const [note, setNote] = useState("");

  const initialTrimester = (loc?.state?.trimester as Trimester) || "IV";
  const [trimester, setTrimester] = useState<Trimester>(initialTrimester);

  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(STUDENTS.map((s) => [s.id, false]))
  );

  const selectedIds = useMemo(() => Object.entries(selected).filter(([, v]) => v).map(([k]) => k), [selected]);
  const allSelected = selectedIds.length === STUDENTS.length;

  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState<string>("");

  const [inbox, setInbox] = useState<TransferRow[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxMsg, setInboxMsg] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setMentorId(data.user?.id ?? "");
    });
  }, []);

  // Load mentor directory for dropdown
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, email, is_active")
        .eq("is_active", true);

      if (error) return;
      setProfiles((data as ProfileRow[]) || []);
    })();
  }, []);

  // Load inbox (pending transfers to me)
  async function refreshInbox() {
    if (!mentorId) return;
    setLoadingInbox(true);
    setInboxMsg("");

    const { data, error } = await supabase
      .from("knowledge_transfers")
      .select("*")
      .eq("to_mentor", mentorId)
      .order("created_at", { ascending: false });

    if (error) {
      setInboxMsg(error.message);
      setLoadingInbox(false);
      return;
    }
    setInbox((data as TransferRow[]) || []);
    setLoadingInbox(false);
  }

  useEffect(() => {
    if (!mentorId) return;
    refreshInbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentorId]);

  function toggleAll() {
    const next = !allSelected;
    setSelected(Object.fromEntries(STUDENTS.map((s) => [s.id, next])));
  }

  function toggleOne(id: string) {
    setSelected((p) => ({ ...p, [id]: !p[id] }));
  }

  async function loadMyRecord(studentId: string) {
    if (!mentorId) return null;

    const { data, error } = await supabase
      .from("mentoring_records")
      .select("data")
      .eq("mentor_id", mentorId)
      .eq("student_id", studentId)
      .eq("trimester", trimester)
      .maybeSingle();

    if (error) return null;
    return (data?.data as StudentRecord) ?? null;
  }

  async function sendTransfer() {
    setSendMsg("");
    if (!mentorId) return setSendMsg("Not logged in.");
    if (!toMentorId) return setSendMsg("Choose a teacher to transfer to.");
    if (selectedIds.length === 0) return setSendMsg("Select at least one student.");

    setSending(true);
    try {
      // build payload snapshot (student_id -> record)
      const payload: Record<string, StudentRecord> = {};
      for (const sid of selectedIds) {
        const rec = await loadMyRecord(sid);
        if (rec) payload[sid] = rec;
      }

      const { error } = await supabase.from("knowledge_transfers").insert({
        from_mentor: mentorId,
        to_mentor: toMentorId,
        student_ids: selectedIds,
        trimester,
        payload,
        note: note.trim() ? note.trim() : null,
        status: "pending",
      });

      if (error) {
        setSendMsg(error.message);
      } else {
        setSendMsg("Transfer sent ✅");
        setSelected(Object.fromEntries(STUDENTS.map((s) => [s.id, false])));
        setNote("");
      }
    } finally {
      setSending(false);
    }
  }

  async function importTransfer(t: TransferRow) {
    setInboxMsg("");
    // Import into MY mentoring_records (runs as recipient)
    const entries = Object.entries(t.payload || {});
    if (entries.length === 0) {
      setInboxMsg("This transfer has no saved data to import (sender may not have saved).");
      return;
    }

    for (const [studentId, record] of entries) {
      const { error } = await supabase.from("mentoring_records").upsert(
        {
          mentor_id: mentorId,
          student_id: studentId,
          trimester: t.trimester,
          data: record,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "mentor_id,student_id,trimester" }
      );

      if (error) {
        setInboxMsg(`Import failed: ${error.message}`);
        return;
      }
    }

    // Mark transfer accepted
    const { error: upErr } = await supabase
      .from("knowledge_transfers")
      .update({ status: "accepted" })
      .eq("id", t.id);

    if (upErr) setInboxMsg(upErr.message);
    else {
      setInboxMsg("Imported successfully ✅");
      refreshInbox();
    }
  }

  async function dismissTransfer(t: TransferRow) {
    setInboxMsg("");
    const { error } = await supabase.from("knowledge_transfers").update({ status: "dismissed" }).eq("id", t.id);
    if (error) setInboxMsg(error.message);
    else refreshInbox();
  }

  const mentorOptions = useMemo(() => profiles.filter((p) => p.id !== mentorId), [profiles, mentorId]);
  const pendingCount = inbox.filter((t) => t.status === "pending").length;

  return (
    <div className="app">
      <div className="container">
        <div className="card">
          <div className="cardHeader transferHeader">
            <div className="cardTitleGroup">
              <h2>Transfer Knowledge</h2>
              <span className="hintPill">Send selected students’ saved notes to another mentor</span>
            </div>
            <button className="btn" onClick={() => nav(-1)} type="button">
              Back
            </button>
          </div>

          <div className="transferGrid">
            <div className="transferBox">
              <div className="transferRow">
                <label className="trimesterLabel">
                  Trimester
                  <select className="trimesterSelect" value={trimester} onChange={(e) => setTrimester(e.target.value as Trimester)}>
                    {TRIMESTERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="trimesterLabel">
                  Transfer to
                  <select className="trimesterSelect" value={toMentorId} onChange={(e) => setToMentorId(e.target.value)}>
                    <option value="">Select mentor…</option>
                    {mentorOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {nameFromProfile(p)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="transferRow">
                <button type="button" className="btn" onClick={toggleAll}>
                  {allSelected ? "Unselect all" : "Select all"}
                </button>
                <div className="transferMeta">{selectedIds.length} selected</div>
              </div>
              <div className="transferList">
                {STUDENTS.map((s) => (
                    <div key={s.id} className="transferStudentCard">
                    <label className="transferStudentRow">
                        <input
                        type="checkbox"
                        className="transferCheckbox"
                        checked={!!selected[s.id]}
                        onChange={() => toggleOne(s.id)}
                        />

                        {/* This copies the "Student Details card" style */}
                        <div className="transferLicense">
                        <div className="transferAvatar" aria-hidden="true">
                            {s.name
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((x) => x[0].toUpperCase())
                            .join("")}
                        </div>

                        <div className="transferMeta">
                            <div className="transferName">{s.name}</div>

                            <div className="transferSmall">
                            <span>
                                <b>Reg No:</b> {s.regNo}
                            </span>
                            <span>
                                <b>Class:</b> {s.classSection}
                            </span>
                            <span>
                                <b>Trimester:</b> {trimester}
                            </span>
                            </div>
                        </div>
                        </div>
                    </label>
                    </div>
                ))}
                </div>

              <div className="transferNote">
                <div className="paramTitle">Optional note</div>
                <textarea
                  className="textArea"
                  rows={3}
                  placeholder="Add context for the receiving mentor…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div className="transferActions">
                <button className="btn primary" type="button" onClick={sendTransfer} disabled={sending}>
                  {sending ? "Sending…" : "Submit transfer"}
                </button>
                {sendMsg && <div className="transferMsg">{sendMsg}</div>}
              </div>
            </div>

            <div className="transferBox">
              <div className="cardHeader" style={{ padding: 0, border: 0, marginBottom: 12 }}>
                <div className="cardTitleGroup">
                  <h2>Inbox</h2>
                  <span className="hintPill">Pending: {pendingCount}</span>
                </div>
                <button className="btn" type="button" onClick={refreshInbox} disabled={loadingInbox}>
                  {loadingInbox ? "Refreshing…" : "Refresh"}
                </button>
              </div>

              {inboxMsg && <div className="savedLine">{inboxMsg}</div>}

              <div className="transferInbox">
                {inbox.length === 0 ? (
                  <div className="lockNote">No transfers yet.</div>
                ) : (
                  inbox.map((t) => (
                    <div key={t.id} className={`inboxCard ${t.status}`}>
                      <div className="inboxTop">
                        <div className="inboxTitle">
                          Trimester <b>{t.trimester}</b> • Students <b>{t.student_ids.length}</b>
                        </div>
                        <div className="inboxStatus">{t.status.toUpperCase()}</div>
                      </div>

                      {t.note && <div className="inboxNote">“{t.note}”</div>}

                      {t.status === "pending" && (
                        <div className="inboxActions">
                          <button className="btn primary" type="button" onClick={() => importTransfer(t)}>
                            Import
                          </button>
                          <button className="btn" type="button" onClick={() => dismissTransfer(t)}>
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="lockNote">
            Tip: transfers include a snapshot of saved notes for the selected trimester. Recipient imports into their own records.
          </div>
        </div>
      </div>
    </div>
  );
}

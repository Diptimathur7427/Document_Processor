// ─── pages/jobs/[id].tsx ──────────────────────────────────────────────────────
// Detail page for a single document/job.
// Shows:  live progress bar  →  extracted result (editable)  →  finalize & export

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import {
  getDocument,
  updateResult,
  finalizeDocument,
  subscribeToProgress,
  exportUrl,
  Document,
} from "../../api";

// ── Progress event shape ──────────────────────────────────────────────────────
interface ProgressEvent {
  event:   string;
  message: string;
  percent: number;
}

export default function JobDetail() {
  const router = useRouter();
  const { id }  = router.query as { id: string };

  // ── State ─────────────────────────────────────────────────────────────────
  const [doc,       setDoc]      = useState<Document | null>(null);
  const [events,    setEvents]   = useState<ProgressEvent[]>([]);
  const [progress,  setProgress] = useState(0);
  const [editing,   setEditing]  = useState(false);
  const [editData,  setEditData] = useState<Record<string, string>>({});
  const [saving,    setSaving]   = useState(false);
  const [finalizing,setFinalizing] = useState(false);
  const [error,     setError]    = useState("");
  const logRef  = useRef<HTMLDivElement>(null);
  const unsubRef = useRef<(() => void) | null>(null);

  // ── Load document & subscribe to SSE ─────────────────────────────────────
  useEffect(() => {
    if (!id) return;

    // Fetch document info
    getDocument(id).then((d) => {
      setDoc(d);
      // If already completed/failed, prefill editData
      if (d.result) {
        setEditData(
          Object.fromEntries(
            Object.entries(d.result).map(([k, v]) => [k, String(v)])
          )
        );
        setProgress(100);
      }
    });

    // Subscribe to live progress events (SSE)
    unsubRef.current = subscribeToProgress(id, (evt) => {
      setEvents((prev) => [...prev, evt]);
      if (evt.percent > 0) setProgress(evt.percent);

      // When job finishes, reload the full document from DB
      if (evt.event === "job_completed" || evt.event === "job_failed") {
        setTimeout(() => {
          getDocument(id).then((d) => {
            setDoc(d);
            if (d.result) {
              setEditData(
                Object.fromEntries(
                  Object.entries(d.result).map(([k, v]) => [k, String(v)])
                )
              );
            }
          });
        }, 500);
      }
    });

    return () => { unsubRef.current?.(); };
  }, [id]);

  // Auto-scroll event log to bottom
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [events]);

  // ── Save edited result ────────────────────────────────────────────────────
  async function handleSave() {
    if (!doc) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateResult(doc.id, editData);
      setDoc(updated);
      setEditing(false);
    } catch {
      setError("Failed to save changes.");
    } finally {
      setSaving(false);
    }
  }

  // ── Finalize ──────────────────────────────────────────────────────────────
  async function handleFinalize() {
    if (!doc) return;
    setFinalizing(true);
    try {
      const updated = await finalizeDocument(doc.id);
      setDoc(updated);
    } catch {
      setError("Finalization failed.");
    } finally {
      setFinalizing(false);
    }
  }

  if (!doc) return (
    <div style={{ padding: "2rem", textAlign: "center" }}>Loading…</div>
  );

  const isFinalized = !!doc.finalized_at;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Nav ──────────────────────────────────────────────────────────── */}
      <nav>
        <span className="brand">📄 DocProcessor</span>
        <Link href="/">← Back to Dashboard</Link>
      </nav>

      <div className="container">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>{doc.filename}</h1>
          <span className={`badge badge-${doc.status}`}>{doc.status}</span>
          {isFinalized && (
            <span style={{ color: "#16a34a", fontWeight: 600, fontSize: ".9rem" }}>
              ✅ Finalized {new Date(doc.finalized_at!).toLocaleString()}
            </span>
          )}
        </div>

        {error && (
          <div style={{ background: "#fee2e2", color: "#b91c1c", padding: ".8rem 1rem", borderRadius: 8, marginBottom: "1rem" }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>

          {/* ── Left: Progress + Event Log ─────────────────────────────── */}
          <div>
            {/* Progress bar */}
            <div className="card">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: ".8rem" }}>
                Processing Progress
              </h2>
              <div className="progress-wrap">
                <div className="progress-bar" style={{ width: `${progress}%` }} />
              </div>
              <p style={{ marginTop: ".5rem", color: "#6b7280", fontSize: ".85rem" }}>
                {progress}% complete
              </p>
            </div>

            {/* Live event log */}
            <div className="card">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: ".8rem" }}>
                Live Event Log
              </h2>
              <div
                ref={logRef}
                style={{
                  height: "260px",
                  overflowY: "auto",
                  background: "#1e1e2e",
                  borderRadius: 8,
                  padding: "1rem",
                  fontFamily: "monospace",
                  fontSize: ".82rem",
                  color: "#cdd6f4",
                }}
              >
                {events.length === 0 && (
                  <span style={{ color: "#6c7086" }}>Waiting for events…</span>
                )}
                {events.map((e, i) => (
                  <div key={i} style={{ marginBottom: ".4rem" }}>
                    <span style={{ color: "#a6e3a1" }}>[{e.event}]</span>{" "}
                    {e.message}
                    {e.percent > 0 && (
                      <span style={{ color: "#f9e2af" }}> ({e.percent}%)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* File info */}
            <div className="card">
              <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: ".8rem" }}>File Info</h2>
              <table>
                <tbody>
                  {[
                    ["File type", doc.file_type],
                    ["File size", `${doc.file_size} bytes`],
                    ["Uploaded",  new Date(doc.created_at).toLocaleString()],
                    ["Updated",   new Date(doc.updated_at).toLocaleString()],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <td style={{ color: "#6b7280", width: "40%" }}>{label}</td>
                      <td>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Right: Extracted Result ─────────────────────────────────── */}
          <div>
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Extracted Result</h2>
                {doc.status === "completed" && !isFinalized && !editing && (
                  <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
                    ✏️ Edit
                  </button>
                )}
              </div>

              {/* Show result if completed */}
              {doc.result && !editing && (
                <table>
                  <tbody>
                    {Object.entries(doc.result).map(([key, value]) => (
                      <tr key={key}>
                        <td style={{ color: "#6b7280", width: "35%", fontWeight: 500 }}>
                          {key}
                        </td>
                        <td>
                          {Array.isArray(value)
                            ? (value as string[]).join(", ")
                            : String(value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* Edit form */}
              {editing && (
                <div style={{ display: "flex", flexDirection: "column", gap: ".8rem" }}>
                  {Object.keys(editData).map((key) => (
                    <div key={key}>
                      <label style={{ fontSize: ".85rem", fontWeight: 600, color: "#374151", display: "block", marginBottom: ".3rem" }}>
                        {key}
                      </label>
                      <input
                        type="text"
                        value={editData[key]}
                        onChange={(e) =>
                          setEditData((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                      />
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: ".8rem", marginTop: ".5rem" }}>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                      {saving ? "Saving…" : "💾 Save Changes"}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setEditing(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Waiting / failed states */}
              {!doc.result && doc.status === "failed" && (
                <p style={{ color: "#dc2626" }}>❌ {doc.error_message || "Job failed"}</p>
              )}
              {!doc.result && doc.status !== "failed" && (
                <p style={{ color: "#6b7280" }}>⏳ Waiting for processing to complete…</p>
              )}
            </div>

            {/* ── Actions ──────────────────────────────────────────────── */}
            {doc.status === "completed" && (
              <div className="card" style={{ display: "flex", flexDirection: "column", gap: ".8rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Actions</h2>

                {!isFinalized && (
                  <button
                    className="btn btn-success"
                    onClick={handleFinalize}
                    disabled={finalizing || editing}
                  >
                    {finalizing ? "Finalizing…" : "✅ Finalize Document"}
                  </button>
                )}

                <div style={{ display: "flex", gap: ".8rem" }}>
                  <a href={exportUrl(doc.id, "json")} target="_blank" rel="noreferrer">
                    <button className="btn btn-secondary">⬇️ Export JSON</button>
                  </a>
                  <a href={exportUrl(doc.id, "csv")} target="_blank" rel="noreferrer">
                    <button className="btn btn-secondary">⬇️ Export CSV</button>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

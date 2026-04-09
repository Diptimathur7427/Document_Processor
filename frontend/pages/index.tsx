// ─── pages/index.tsx ──────────────────────────────────────────────────────────

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  uploadDocuments,
  listDocuments,
  retryDocument,
  deleteDocument, // ✅ ADD THIS
  Document,
  JobStatus,
} from "../api";

// ── Helper
function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Badge
function Badge({ status }: { status: JobStatus }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}

export default function Dashboard() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilt, setStatusFilt] = useState<JobStatus | "">("");
  const [sortBy, setSortBy] = useState("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Load docs
  const load = useCallback(async () => {
    try {
      const data = await listDocuments({
        search: search || undefined,
        status: (statusFilt as JobStatus) || undefined,
        sort_by: sortBy,
        order,
      });
      setDocs(data);
    } catch {
      setError("Failed to load documents");
    }
  }, [search, statusFilt, sortBy, order]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, [load]);

  // ── Upload
  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      await uploadDocuments(Array.from(files));
      await load();
    } catch {
      setError("Upload failed. Is the backend running?");
    } finally {
      setUploading(false);
    }
  }

  // ── Retry
  async function handleRetry(id: string) {
    await retryDocument(id);
    await load();
  }

  // 🆕 ── DELETE FUNCTION
  async function handleDelete(id: string) {
    try {
      if (!confirm("Are you sure you want to delete this document?")) return;

      await deleteDocument(id);
      alert("Deleted successfully");

      await load(); // refresh list
    } catch (err) {
      console.error(err);
      setError("Delete failed");
    }
  }

  return (
    <>
      <nav>
        <span className="brand">📄 DocProcessor</span>
        <Link href="/">Dashboard</Link>
      </nav>

      <div className="container">
        <h1 className="page-title">Document Processing Dashboard</h1>

        {/* Upload */}
        <div className="card">
          <h2 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>
            Upload Documents
          </h2>

          <div
            className={`upload-zone ${dragOver ? "drag-over" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            {uploading ? (
              <p>⏳ Uploading…</p>
            ) : (
              <>
                <p style={{ fontSize: "2rem" }}>☁️</p>
                <p><strong>Click or drag & drop</strong> files here</p>
              </>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            style={{ display: "none" }}
            onChange={(e) => handleFiles(e.target.files)}
          />

          {error && (
            <p style={{ color: "#dc2626", marginTop: ".8rem" }}>⚠️ {error}</p>
          )}
        </div>

        {/* Table */}
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Filename</th>
                <th>Size</th>
                <th>Status</th>
                <th>Uploaded</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc.id}>
                  <td>{doc.filename}</td>
                  <td>{humanSize(doc.file_size)}</td>
                  <td><Badge status={doc.status} /></td>
                  <td>{new Date(doc.created_at).toLocaleString()}</td>
                  <td style={{ display: "flex", gap: ".5rem" }}>
                    
                    <Link href={`/jobs/${doc.id}`}>
                      <button className="btn btn-secondary btn-sm">View</button>
                    </Link>

                    {doc.status === "failed" && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRetry(doc.id)}
                      >
                        Retry
                      </button>
                    )}

                    {/* 🆕 DELETE BUTTON */}
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(doc.id)}
                    >
                      Delete
                    </button>

                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

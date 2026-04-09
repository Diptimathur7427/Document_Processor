// ─── api.ts ───────────────────────────────────────────────────────────────────
// Centralises all calls to the FastAPI backend.
// Every page imports functions from here — no fetch() scattered around.

import axios from "axios";

// Base URL — read from env so it works in Docker and locally
const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const api  = axios.create({ baseURL: BASE });

// ── TypeScript types matching the backend Pydantic schemas ────────────────────
export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface Document {
  id:            string;
  filename:      string;
  file_size:     number;
  file_type:     string;
  status:        JobStatus;
  result:        Record<string, unknown> | null;
  error_message: string | null;
  created_at:    string;
  updated_at:    string;
  finalized_at:  string | null;
}

// ── API functions ──────────────────────────────────────────────────────────────

/** Upload one or more files */
export async function uploadDocuments(files: File[]): Promise<any> {
  const form = new FormData()

  // sirf first file bhejo
  form.append("file", files[0])

  const { data } = await api.post("/upload", form)
  return data
}
/** List all documents — optional search, status filter, sort */
export async function listDocuments(params?: {
  search?: string;
  status?: JobStatus;
  sort_by?: string;
  order?: "asc" | "desc";
}): Promise<Document[]> {
  const { data } = await api.get<Document[]>("/documents", { params });
  return data;
}

/** Get a single document by ID */
export async function getDocument(id: string): Promise<Document> {
  const { data } = await api.get<Document>(`/documents/${id}`);
  return data;
}

/** Save user edits to the extracted result */
export async function updateResult(
  id: string,
  result: Record<string, unknown>
): Promise<Document> {
  const { data } = await api.put<Document>(`/documents/${id}/result`, { result });
  return data;
}

/** Finalize a document (locks the result) */
export async function finalizeDocument(id: string): Promise<Document> {
  const { data } = await api.post<Document>(`/documents/${id}/finalize`);
  return data;
}

/** Retry a failed job */
export async function retryDocument(id: string): Promise<Document> {
  const { data } = await api.post<Document>(`/documents/${id}/retry`);
  return data;
}

/** Get the download URL for export */
export function exportUrl(id: string, format: "json" | "csv"): string {
  return `${BASE}/documents/${id}/export?format=${format}`;
}

/** Connect to the SSE progress stream — returns a cleanup function */
export function subscribeToProgress(
  docId: string,
  onEvent: (event: { event: string; message: string; percent: number }) => void
): () => void {
  const source = new EventSource(`${BASE}/progress/${docId}`);
  source.onmessage = (e) => {
    try {
      onEvent(JSON.parse(e.data));
    } catch {
      /* ignore parse errors */
    }
  };
  return () => source.close();   // call this to unsubscribe
}

export async function deleteDocument(id: string) {
  const res = await api.delete(`/documents/${id}`);
  return res.data;
}
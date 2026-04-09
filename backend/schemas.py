# ─── schemas.py ───────────────────────────────────────────────────────────────
# Pydantic schemas = data shapes for API requests and responses.
# FastAPI uses these to automatically validate input and format output.

from pydantic import BaseModel
from datetime import datetime
from typing import Optional, Dict, Any
from uuid import UUID
from models import JobStatus


# ── What we send BACK to the client when listing/getting a document ────────────
class DocumentOut(BaseModel):
    id:            UUID
    filename:      str
    file_size:     int
    file_type:     str
    status:        JobStatus
    result:        Optional[Dict[str, Any]] = None   # extracted fields
    error_message: Optional[str]            = None
    created_at:    datetime
    updated_at:    datetime
    finalized_at:  Optional[datetime]       = None

    class Config:
        from_attributes = True   # lets Pydantic read SQLAlchemy model objects

    # Custom: expose result_json as a parsed dict called "result"
    @classmethod
    def from_orm_custom(cls, doc):
        data = {
            "id":            doc.id,
            "filename":      doc.filename,
            "file_size":     doc.file_size,
            "file_type":     doc.file_type,
            "status":        doc.status,
            "result":        doc.get_result(),
            "error_message": doc.error_message,
            "created_at":    doc.created_at,
            "updated_at":    doc.updated_at,
            "finalized_at":  doc.finalized_at,
        }
        return cls(**data)


# ── Payload to UPDATE the extracted result (user edits before finalizing) ──────
class UpdateResultRequest(BaseModel):
    result: Dict[str, Any]


# ── Generic response message ───────────────────────────────────────────────────
class MessageResponse(BaseModel):
    message: str


# ── Progress event shape (published to Redis, streamed to frontend) ────────────
class ProgressEvent(BaseModel):
    job_id:  str
    event:   str    # e.g. "document_parsing_started"
    message: str    # human-readable description
    percent: int    # 0 – 100

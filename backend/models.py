# ─── models.py ────────────────────────────────────────────────────────────────
# SQLAlchemy models = Python classes that map to database tables.
# Each class = one table.  Each class attribute = one column.

import uuid
import json
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Text, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from database import Base
import enum


# ── Job status choices ─────────────────────────────────────────────────────────
class JobStatus(str, enum.Enum):
    QUEUED     = "queued"      # job created, waiting for worker
    PROCESSING = "processing"  # worker is actively working
    COMPLETED  = "completed"   # all done ✓
    FAILED     = "failed"      # something went wrong ✗


# ── Document table ─────────────────────────────────────────────────────────────
class Document(Base):
    __tablename__ = "documents"   # actual table name in PostgreSQL

    # Primary key — a UUID so we never get ID collisions
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )

    # ── File info ────────────────────────────────────────────────────────────
    filename      = Column(String, nullable=False)       # original file name
    file_path     = Column(String, nullable=False)       # path on disk
    file_size     = Column(Integer, nullable=False)      # bytes
    file_type     = Column(String, nullable=False)       # e.g. "application/pdf"

    # ── Job status ───────────────────────────────────────────────────────────
    status        = Column(
        SAEnum(JobStatus),
        default=JobStatus.QUEUED,
        nullable=False
    )

    # ── Processing result (stored as JSON string) ─────────────────────────────
    # Once Celery finishes, the extracted fields are stored here.
    result_json   = Column(Text, nullable=True)

    # ── Error message if job failed ──────────────────────────────────────────
    error_message = Column(Text, nullable=True)

    # ── Timestamps ───────────────────────────────────────────────────────────
    created_at    = Column(DateTime, default=datetime.utcnow)
    updated_at    = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    finalized_at  = Column(DateTime, nullable=True)   # set when user finalizes

    # Helper: turn result_json string → Python dict
    def get_result(self):
        if self.result_json:
            return json.loads(self.result_json)
        return None

    # Helper: turn Python dict → result_json string
    def set_result(self, data: dict):
        self.result_json = json.dumps(data)

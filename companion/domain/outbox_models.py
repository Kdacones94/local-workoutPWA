from datetime import datetime
from typing import Optional
from sqlmodel import SQLModel, Field


class EventOutbox(SQLModel, table=True):
    __tablename__ = "event_outbox"

    id: Optional[int] = Field(default=None, primary_key=True)
    event_type: str = Field(index=True)  # e.g., "WORKOUT_COMPLETED", "SESSION_DISCARDED"
    aggregate_type: str = Field(index=True)  # e.g., "WorkoutSession", "ActiveWorkoutDraft"
    aggregate_id: str = Field(index=True)
    payload: str = Field(default="{}")  # JSON string
    status: str = Field(default="PENDING", index=True)  # PENDING, PROCESSED, FAILED
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    processed_at: Optional[datetime] = Field(default=None)
    retry_count: int = Field(default=0)
    error_message: Optional[str] = Field(default=None)

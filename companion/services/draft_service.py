import json
from datetime import datetime
from typing import Optional, Dict, Any
from sqlmodel import Session, select, Field
from domain.models import ActiveWorkoutDraft
from domain.outbox_models import EventOutbox


class DraftService:
    @staticmethod
    def save_draft(
        session: Session,
        user_id: str,
        workout_name: str,
        routine_id: Optional[int],
        start_time: str,
        sets: list,
        notes: Optional[str] = None,
    ) -> ActiveWorkoutDraft:
        """Upsert active workout draft state for a user."""
        try:
            parsed_start = datetime.fromisoformat(start_time.replace("Z", "+00:00"))
        except Exception:
            parsed_start = datetime.utcnow()

        draft = session.exec(
            select(ActiveWorkoutDraft).where(ActiveWorkoutDraft.user_id == user_id)
        ).first()

        state_payload = {
            "workout_name": workout_name,
            "routine_id": routine_id,
            "start_time": start_time,
            "sets": sets,
            "notes": notes,
            "updated_at": datetime.utcnow().isoformat(),
        }

        if draft:
            draft.workout_name = workout_name
            draft.routine_id = routine_id
            draft.start_time = parsed_start
            draft.state_json = json.dumps(state_payload)
            draft.updated_at = datetime.utcnow()
        else:
            draft = ActiveWorkoutDraft(
                user_id=user_id,
                routine_id=routine_id,
                workout_name=workout_name,
                start_time=parsed_start,
                state_json=json.dumps(state_payload),
                updated_at=datetime.utcnow(),
            )
            session.add(draft)

        session.commit()
        session.refresh(draft)
        return draft

    @staticmethod
    def get_draft(session: Session, user_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve active workout draft for a user."""
        draft = session.exec(
            select(ActiveWorkoutDraft).where(ActiveWorkoutDraft.user_id == user_id)
        ).first()

        if not draft:
            return None

        try:
            state_data = json.loads(draft.state_json)
        except Exception:
            state_data = {}

        return {
            "user_id": draft.user_id,
            "routine_id": draft.routine_id,
            "workout_name": draft.workout_name,
            "start_time": draft.start_time.isoformat(),
            "updated_at": draft.updated_at.isoformat(),
            "state": state_data,
        }

    @staticmethod
    def discard_draft(session: Session, user_id: str) -> bool:
        """Discard active workout draft and register SESSION_DISCARDED outbox event."""
        draft = session.exec(
            select(ActiveWorkoutDraft).where(ActiveWorkoutDraft.user_id == user_id)
        ).first()

        if not draft:
            return False

        # Add event to outbox within the same transaction
        event = EventOutbox(
            event_type="SESSION_DISCARDED",
            aggregate_type="ActiveWorkoutDraft",
            aggregate_id=user_id,
            payload=json.dumps({"user_id": user_id, "discarded_at": datetime.utcnow().isoformat()}),
            status="PENDING",
            created_at=datetime.utcnow(),
        )
        session.add(event)
        session.delete(draft)
        session.commit()
        return True

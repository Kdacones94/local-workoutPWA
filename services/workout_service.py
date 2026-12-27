import json
from datetime import datetime
from typing import Optional, List, Dict, Any
from sqlmodel import Session, select
from domain.models import WorkoutSession, WorkoutSet, Exercise, ActiveWorkoutDraft
from domain.outbox_models import EventOutbox


def main():
    print("This module is not intended to be run directly. It provides services for workout persistence and draft management.")


class WorkoutPersistenceService:
    @staticmethod
    def complete_workout(
        session: Session,
        user_id: str,
        workout_name: str,
        date_str: str,
        day_of_week: Optional[str],
        notes: Optional[str],
        sets_data: List[Dict[str, Any]],
    ) -> WorkoutSession:
        """
        Persist a completed workout session and sets atomically using the
        Transactional Outbox pattern.
        """
        try:
            parsed_date = datetime.fromisoformat(
                date_str.replace("Z", "+00:00"))
        except Exception:
            parsed_date = datetime.utcnow()

        if not day_of_week:
            day_of_week = parsed_date.strftime("%A")

        # 1. Create WorkoutSession
        workout_session = WorkoutSession(
            user_id=user_id,
            workout_name=workout_name or "Workout",
            date=parsed_date,
            day_of_week=day_of_week,
            notes=notes,
            created_at=datetime.utcnow(),
        )
        session.add(workout_session)
        session.flush()  # populate workout_session.id

        # 2. Add sets and ensure exercise foreign keys exist
        total_volume = 0.0
        set_count = 0

        for item in sets_data:
            raw_ex_id = item.get("exercise_id", 1)

            # Check if exercise exists; if not, create fallback exercise
            exercise = session.get(Exercise, raw_ex_id)
            if not exercise:
                exercise = Exercise(
                    id=raw_ex_id,
                    name=f"Exercise #{raw_ex_id}",
                    category="Other",
                    equipment="Barbell",
                    is_custom=False,
                )
                session.add(exercise)
                session.flush()

            weight = item.get("weight")
            reps = item.get("reps")
            is_warmup = bool(item.get("is_warmup", False))

            if weight and reps and not is_warmup:
                total_volume += float(weight) * float(reps)

            new_set = WorkoutSet(
                session_id=workout_session.id,
                exercise_id=exercise.id,
                set_order=item.get("set_order", set_count + 1),
                weight=weight,
                weight_unit=item.get("weight_unit", "lbs"),
                reps=reps,
                distance=item.get("distance"),
                distance_unit=item.get("distance_unit"),
                duration=item.get("duration"),
                rest_timer=item.get("rest_timer"),
                rpe=item.get("rpe"),
                superset_id=item.get("superset_id"),
                superset_rest_seconds=item.get("superset_rest_seconds"),
                is_warmup=is_warmup,
                completed=item.get("completed", True),
                notes=item.get("notes"),
            )
            session.add(new_set)
            set_count += 1

        # 3. Clean up active draft for this user if exists
        draft = session.exec(
            select(ActiveWorkoutDraft).where(
                ActiveWorkoutDraft.user_id == user_id)
        ).first()
        if draft:
            session.delete(draft)

        # 4. Insert Transactional Outbox Event
        event_payload = {
            "session_id": workout_session.id,
            "user_id": user_id,
            "workout_name": workout_session.workout_name,
            "date": workout_session.date.isoformat(),
            "set_count": set_count,
            "total_volume": round(total_volume, 2),
            "completed_at": datetime.utcnow().isoformat(),
        }

        outbox_event = EventOutbox(
            event_type="WORKOUT_COMPLETED",
            aggregate_type="WorkoutSession",
            aggregate_id=str(workout_session.id),
            payload=json.dumps(event_payload),
            status="PENDING",
            created_at=datetime.utcnow(),
        )
        session.add(outbox_event)

        # 5. Commit whole transaction
        session.commit()
        session.refresh(workout_session)
        return workout_session

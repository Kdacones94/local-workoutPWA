from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlmodel import Session
from config.database import get_session
from services.draft_service import DraftService
from services.workout_service import WorkoutPersistenceService
from services.analytics_service import AnalyticsAndExportService

router = APIRouter(prefix="/api/state", tags=["Workout State"])


class ActiveSetSchema(BaseModel):
    exercise_id: int
    set_order: int = 1
    weight: Optional[float] = None
    weight_unit: str = "lbs"
    reps: Optional[int] = None
    distance: Optional[float] = None
    distance_unit: Optional[str] = None
    duration: Optional[str] = None
    rest_timer: Optional[str] = None
    rpe: Optional[float] = None
    superset_id: Optional[str] = None
    superset_rest_seconds: Optional[int] = None
    is_warmup: bool = False
    completed: bool = True
    notes: Optional[str] = None


class SaveStateRequest(BaseModel):
    user_id: str = "default_user"
    routine_id: Optional[int] = None
    workout_name: str = "Workout"
    start_time: str
    sets: List[ActiveSetSchema] = []
    notes: Optional[str] = None


class CompleteWorkoutRequest(BaseModel):
    user_id: str = "default_user"
    workout_name: str = "Workout"
    date: str
    day_of_week: Optional[str] = None
    notes: Optional[str] = None
    sets: List[ActiveSetSchema] = []


@router.get("/active/{user_id}")
def get_active_workout(user_id: str, session: Session = Depends(get_session)):
    """Retrieve the current active workout draft for a user."""
    draft = DraftService.get_draft(session, user_id)
    if not draft:
        raise HTTPException(status_code=404, detail="No active workout draft found for user.")
    return draft


@router.put("/active")
def save_active_workout(req: SaveStateRequest, session: Session = Depends(get_session)):
    """Save or update active workout draft state."""
    sets_data = [s.dict() for s in req.sets]
    draft = DraftService.save_draft(
        session=session,
        user_id=req.user_id,
        workout_name=req.workout_name,
        routine_id=req.routine_id,
        start_time=req.start_time,
        sets=sets_data,
        notes=req.notes,
    )
    return {"status": "saved", "user_id": draft.user_id, "updated_at": draft.updated_at.isoformat()}


@router.delete("/active/{user_id}")
def discard_active_workout(user_id: str, session: Session = Depends(get_session)):
    """Discard an active workout draft and register an outbox event."""
    success = DraftService.discard_draft(session, user_id)
    if not success:
        raise HTTPException(status_code=404, detail="No active workout draft found to discard.")
    return {"status": "discarded", "user_id": user_id}


@router.post("/complete")
def complete_workout(req: CompleteWorkoutRequest, session: Session = Depends(get_session)):
    """
    Atomically complete a workout session, write sets, delete active draft,
    and generate a Transactional Outbox WORKOUT_COMPLETED event.
    """
    sets_data = [s.model_dump() for s in req.sets]
    workout = WorkoutPersistenceService.complete_workout(
        session=session,
        user_id=req.user_id,
        workout_name=req.workout_name,
        date_str=req.date,
        day_of_week=req.day_of_week,
        notes=req.notes,
        sets_data=sets_data,
    )
    return {
        "status": "completed",
        "session_id": workout.id,
        "workout_name": workout.workout_name,
        "date": workout.date.isoformat(),
        "sets_count": len(sets_data),
    }


@router.get("/summary/{user_id}")
def get_user_summary(user_id: str = "default_user", session: Session = Depends(get_session)):
    """Retrieve aggregated workout metrics and total volume."""
    return AnalyticsAndExportService.get_summary_metrics(session, user_id)


@router.get("/export/csv")
def export_strong_csv(user_id: str = "default_user", session: Session = Depends(get_session)):
    """Export database workouts as 100% compliant Strong CSV."""
    csv_content = AnalyticsAndExportService.export_strong_csv(session, user_id)
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="Strong_Export.csv"'},
    )

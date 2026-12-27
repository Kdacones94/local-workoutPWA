from datetime import datetime
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship


class Exercise(SQLModel, table=True):
    __tablename__ = "exercises"

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    category: str = Field(default="Other", index=True)
    equipment: str = Field(default="Barbell")
    is_custom: bool = Field(default=False)
    notes: Optional[str] = Field(default=None)

    sets: List["WorkoutSet"] = Relationship(back_populates="exercise")


class WorkoutSession(SQLModel, table=True):
    __tablename__ = "workout_sessions"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: str = Field(default="default_user", index=True)
    workout_name: str = Field(default="Workout")
    date: datetime = Field(default_factory=datetime.utcnow, index=True)
    day_of_week: Optional[str] = Field(default=None)
    duration_seconds: Optional[int] = Field(default=None)
    notes: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    sets: List["WorkoutSet"] = Relationship(back_populates="session", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class WorkoutSet(SQLModel, table=True):
    __tablename__ = "workout_sets"

    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: int = Field(foreign_key="workout_sessions.id", index=True)
    exercise_id: int = Field(foreign_key="exercises.id", index=True)
    set_order: int = Field(default=1)
    weight: Optional[float] = Field(default=None)
    weight_unit: str = Field(default="lbs")
    reps: Optional[int] = Field(default=None)
    distance: Optional[float] = Field(default=None)
    distance_unit: Optional[str] = Field(default=None)
    duration: Optional[str] = Field(default=None)
    rest_timer: Optional[str] = Field(default=None)
    rpe: Optional[float] = Field(default=None)
    superset_id: Optional[str] = Field(default=None, index=True)
    superset_rest_seconds: Optional[int] = Field(default=None)
    is_warmup: bool = Field(default=False)
    completed: bool = Field(default=True)
    notes: Optional[str] = Field(default=None)

    session: Optional[WorkoutSession] = Relationship(back_populates="sets")
    exercise: Optional[Exercise] = Relationship(back_populates="sets")


class ActiveWorkoutDraft(SQLModel, table=True):
    __tablename__ = "active_workout_drafts"

    user_id: str = Field(primary_key=True)
    routine_id: Optional[int] = Field(default=None)
    workout_name: str = Field(default="Workout")
    start_time: datetime = Field(default_factory=datetime.utcnow)
    state_json: str = Field(default="{}")
    updated_at: datetime = Field(default_factory=datetime.utcnow)

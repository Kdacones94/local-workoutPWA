import csv
import io
from typing import List, Dict, Any
from sqlmodel import Session, select
from domain.models import WorkoutSession, WorkoutSet, Exercise


class AnalyticsAndExportService:
    @staticmethod
    def get_summary_metrics(session: Session, user_id: str = "default_user") -> Dict[str, Any]:
        """Calculate overall training volume, sessions, and sets."""
        sessions = session.exec(
            select(WorkoutSession).where(WorkoutSession.user_id == user_id)
        ).all()

        total_sessions = len(sessions)
        session_ids = [s.id for s in sessions if s.id is not None]

        if not session_ids:
            return {
                "total_sessions": 0,
                "total_sets": 0,
                "total_volume_lbs": 0.0,
                "exercises_tracked": 0,
            }

        sets = session.exec(
            select(WorkoutSet).where(WorkoutSet.session_id.in_(session_ids))
        ).all()

        total_volume = 0.0
        for s in sets:
            if s.weight and s.reps and not s.is_warmup:
                total_volume += float(s.weight) * float(s.reps)

        distinct_exercises = len(set(s.exercise_id for s in sets))

        return {
            "total_sessions": total_sessions,
            "total_sets": len(sets),
            "total_volume_lbs": round(total_volume, 2),
            "exercises_tracked": distinct_exercises,
        }

    @staticmethod
    def export_strong_csv(session: Session, user_id: str = "default_user") -> str:
        """
        Generate 100% compliant Strong CSV string from database records.
        """
        output = io.StringIO()
        fieldnames = [
            "Date",
            "Workout Name",
            "Duration",
            "Exercise Name",
            "Set Order",
            "Weight",
            "Reps",
            "Distance",
            "Seconds",
            "Notes",
            "Workout Notes",
            "RPE",
        ]
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()

        sessions = session.exec(
            select(WorkoutSession)
            .where(WorkoutSession.user_id == user_id)
            .order_by(WorkoutSession.date.asc())
        ).all()

        for s in sessions:
            date_str = s.date.strftime("%Y-%m-%d %H:%M:%S")
            duration_str = f"{s.duration_seconds // 60}m" if s.duration_seconds else "45m"
            workout_notes = s.notes or ""

            session_sets = session.exec(
                select(WorkoutSet, Exercise)
                .join(Exercise, WorkoutSet.exercise_id == Exercise.id)
                .where(WorkoutSet.session_id == s.id)
                .order_by(WorkoutSet.set_order.asc())
            ).all()

            for w_set, exercise in session_sets:
                writer.writerow({
                    "Date": date_str,
                    "Workout Name": s.workout_name,
                    "Duration": duration_str,
                    "Exercise Name": exercise.name,
                    "Set Order": w_set.set_order,
                    "Weight": w_set.weight if w_set.weight is not None else "",
                    "Reps": w_set.reps if w_set.reps is not None else "",
                    "Distance": w_set.distance if w_set.distance is not None else "",
                    "Seconds": "",
                    "Notes": w_set.notes or ("Warm-up" if w_set.is_warmup else ""),
                    "Workout Notes": workout_notes,
                    "RPE": w_set.rpe if w_set.rpe is not None else "",
                })

        return output.getvalue()

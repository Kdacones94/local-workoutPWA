import { Exercise, Routine } from '../types';

export const DEFAULT_EXERCISES: Exercise[] = [
  // CHEST
  { id: 'ex_bench_press_barbell', name: 'Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_incline_bench_barbell', name: 'Incline Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_decline_bench_barbell', name: 'Decline Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell', defaultRestSeconds: 90 },
  { id: 'ex_bench_press_dumbbell', name: 'Bench Press (Dumbbell)', category: 'Chest', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_incline_press_dumbbell', name: 'Incline Press (Dumbbell)', category: 'Chest', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_chest_fly_dumbbell', name: 'Chest Fly (Dumbbell)', category: 'Chest', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_cable_crossover', name: 'Cable Crossover', category: 'Chest', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_chest_press_machine', name: 'Chest Press (Machine)', category: 'Chest', equipment: 'Machine', defaultRestSeconds: 90 },
  { id: 'ex_pec_deck', name: 'Pec Deck / Machine Fly', category: 'Chest', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_push_up', name: 'Push Up', category: 'Chest', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_dips_chest', name: 'Chest Dips', category: 'Chest', equipment: 'Bodyweight', defaultRestSeconds: 90 },

  // BACK
  { id: 'ex_deadlift_barbell', name: 'Deadlift (Barbell)', category: 'Back', equipment: 'Barbell', defaultRestSeconds: 180 },
  { id: 'ex_bent_over_row_barbell', name: 'Bent Over Row (Barbell)', category: 'Back', equipment: 'Barbell', defaultRestSeconds: 90 },
  { id: 'ex_lat_pulldown_cable', name: 'Lat Pulldown (Cable)', category: 'Back', equipment: 'Cable', defaultRestSeconds: 90 },
  { id: 'ex_seated_cable_row', name: 'Seated Cable Row', category: 'Back', equipment: 'Cable', defaultRestSeconds: 90 },
  { id: 'ex_pull_up', name: 'Pull Up', category: 'Back', equipment: 'Bodyweight', defaultRestSeconds: 90 },
  { id: 'ex_chin_up', name: 'Chin Up', category: 'Back', equipment: 'Bodyweight', defaultRestSeconds: 90 },
  { id: 'ex_t_bar_row', name: 'T-Bar Row', category: 'Back', equipment: 'Barbell', defaultRestSeconds: 90 },
  { id: 'ex_dumbbell_row', name: 'Single Arm Dumbbell Row', category: 'Back', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_face_pull_cable', name: 'Face Pull (Cable)', category: 'Back', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_back_extension', name: 'Back Extension / Hyperextension', category: 'Back', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_straight_arm_pulldown', name: 'Straight Arm Pulldown (Cable)', category: 'Back', equipment: 'Cable', defaultRestSeconds: 60 },

  // LEGS
  { id: 'ex_squat_barbell', name: 'Squat (Barbell)', category: 'Legs', equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex_front_squat_barbell', name: 'Front Squat (Barbell)', category: 'Legs', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_leg_press', name: 'Leg Press', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 120 },
  { id: 'ex_romanian_deadlift_barbell', name: 'Romanian Deadlift (Barbell)', category: 'Legs', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_romanian_deadlift_dumbbell', name: 'Romanian Deadlift (Dumbbell)', category: 'Legs', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_leg_extension_machine', name: 'Leg Extension (Machine)', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_lying_leg_curl_machine', name: 'Lying Leg Curl (Machine)', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_seated_leg_curl_machine', name: 'Seated Leg Curl (Machine)', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_standing_calf_raise', name: 'Standing Calf Raise', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_seated_calf_raise', name: 'Seated Calf Raise', category: 'Legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_bulgarian_split_squat', name: 'Bulgarian Split Squat', category: 'Legs', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_walking_lunge', name: 'Walking Lunge', category: 'Legs', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_hip_thrust_barbell', name: 'Hip Thrust (Barbell)', category: 'Legs', equipment: 'Barbell', defaultRestSeconds: 120 },

  // SHOULDERS
  { id: 'ex_overhead_press_barbell', name: 'Overhead Press (Barbell)', category: 'Shoulders', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_shoulder_press_dumbbell', name: 'Shoulder Press (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_lateral_raise_dumbbell', name: 'Lateral Raise (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_lateral_raise_cable', name: 'Lateral Raise (Cable)', category: 'Shoulders', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_front_raise_dumbbell', name: 'Front Raise (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_rear_delt_fly_dumbbell', name: 'Rear Delt Fly (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_rear_delt_fly_machine', name: 'Rear Delt Fly (Machine)', category: 'Shoulders', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_arnold_press_dumbbell', name: 'Arnold Press (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_shrug_barbell', name: 'Shrug (Barbell)', category: 'Shoulders', equipment: 'Barbell', defaultRestSeconds: 60 },
  { id: 'ex_shrug_dumbbell', name: 'Shrug (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },

  // ARMS
  { id: 'ex_bicep_curl_barbell', name: 'Bicep Curl (Barbell)', category: 'Arms', equipment: 'Barbell', defaultRestSeconds: 60 },
  { id: 'ex_bicep_curl_dumbbell', name: 'Bicep Curl (Dumbbell)', category: 'Arms', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_hammer_curl_dumbbell', name: 'Hammer Curl (Dumbbell)', category: 'Arms', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_incline_bicep_curl_dumbbell', name: 'Incline Bicep Curl (Dumbbell)', category: 'Arms', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_preacher_curl', name: 'Preacher Curl (Barbell)', category: 'Arms', equipment: 'Barbell', defaultRestSeconds: 60 },
  { id: 'ex_tricep_rope_pushdown', name: 'Tricep Rope Pushdown', category: 'Arms', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_tricep_bar_pushdown', name: 'Tricep Bar Pushdown', category: 'Arms', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_skull_crusher_barbell', name: 'Skull Crusher (Barbell)', category: 'Arms', equipment: 'Barbell', defaultRestSeconds: 60 },
  { id: 'ex_overhead_tricep_extension', name: 'Overhead Tricep Extension (Dumbbell)', category: 'Arms', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_dips_triceps', name: 'Tricep Dips', category: 'Arms', equipment: 'Bodyweight', defaultRestSeconds: 90 },

  // CORE
  { id: 'ex_plank', name: 'Plank', category: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_hanging_leg_raise', name: 'Hanging Leg Raise', category: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_cable_woodchopper', name: 'Cable Woodchopper', category: 'Core', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_ab_wheel_rollout', name: 'Ab Wheel Rollout', category: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_cable_crunch', name: 'Cable Crunch', category: 'Core', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_russian_twist', name: 'Russian Twist', category: 'Core', equipment: 'Bodyweight', defaultRestSeconds: 60 },

  // CARDIO
  { id: 'ex_treadmill_running', name: 'Treadmill Running', category: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_rowing_machine', name: 'Rowing Machine', category: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_stationary_bike', name: 'Stationary Bike', category: 'Cardio', equipment: 'Machine', defaultRestSeconds: 60 },
];

export const STARTER_ROUTINES: Routine[] = [
  {
    id: 'routine_push_a',
    name: 'Push A (Chest, Shoulders, Triceps)',
    folder: 'Push Pull Legs',
    notes: 'Focus on heavy bench press and progressive overload on lateral delts.',
    exercises: [
      {
        exerciseId: 'ex_bench_press_barbell',
        exerciseName: 'Bench Press (Barbell)',
        category: 'Chest',
        defaultSets: [
          { type: 'warmup', weight: 135, reps: 10 },
          { type: 'normal', weight: 185, reps: 8 },
          { type: 'normal', weight: 205, reps: 6 },
          { type: 'normal', weight: 225, reps: 5 },
        ],
      },
      {
        exerciseId: 'ex_incline_press_dumbbell',
        exerciseName: 'Incline Press (Dumbbell)',
        category: 'Chest',
        defaultSets: [
          { type: 'normal', weight: 70, reps: 10 },
          { type: 'normal', weight: 75, reps: 8 },
          { type: 'normal', weight: 80, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_overhead_press_barbell',
        exerciseName: 'Overhead Press (Barbell)',
        category: 'Shoulders',
        defaultSets: [
          { type: 'normal', weight: 115, reps: 8 },
          { type: 'normal', weight: 125, reps: 6 },
          { type: 'normal', weight: 135, reps: 5 },
        ],
      },
      {
        exerciseId: 'ex_lateral_raise_dumbbell',
        exerciseName: 'Lateral Raise (Dumbbell)',
        category: 'Shoulders',
        defaultSets: [
          { type: 'normal', weight: 25, reps: 15 },
          { type: 'normal', weight: 30, reps: 12 },
          { type: 'drop', weight: 20, reps: 15 },
        ],
      },
      {
        exerciseId: 'ex_tricep_rope_pushdown',
        exerciseName: 'Tricep Rope Pushdown',
        category: 'Arms',
        defaultSets: [
          { type: 'normal', weight: 60, reps: 12 },
          { type: 'normal', weight: 70, reps: 10 },
          { type: 'failure', weight: 70, reps: 12 },
        ],
      },
    ],
  },
  {
    id: 'routine_pull_a',
    name: 'Pull A (Back & Biceps)',
    folder: 'Push Pull Legs',
    notes: 'Heavy deadlifts and vertical pulling focus.',
    exercises: [
      {
        exerciseId: 'ex_deadlift_barbell',
        exerciseName: 'Deadlift (Barbell)',
        category: 'Back',
        defaultSets: [
          { type: 'warmup', weight: 185, reps: 8 },
          { type: 'normal', weight: 275, reps: 5 },
          { type: 'normal', weight: 315, reps: 5 },
          { type: 'normal', weight: 345, reps: 3 },
        ],
      },
      {
        exerciseId: 'ex_pull_up',
        exerciseName: 'Pull Up',
        category: 'Back',
        defaultSets: [
          { type: 'normal', weight: 0, reps: 10 },
          { type: 'normal', weight: 0, reps: 8 },
          { type: 'normal', weight: 0, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_seated_cable_row',
        exerciseName: 'Seated Cable Row',
        category: 'Back',
        defaultSets: [
          { type: 'normal', weight: 140, reps: 10 },
          { type: 'normal', weight: 160, reps: 8 },
          { type: 'normal', weight: 170, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_bicep_curl_barbell',
        exerciseName: 'Bicep Curl (Barbell)',
        category: 'Arms',
        defaultSets: [
          { type: 'normal', weight: 75, reps: 10 },
          { type: 'normal', weight: 85, reps: 8 },
          { type: 'normal', weight: 85, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_hammer_curl_dumbbell',
        exerciseName: 'Hammer Curl (Dumbbell)',
        category: 'Arms',
        defaultSets: [
          { type: 'normal', weight: 35, reps: 12 },
          { type: 'normal', weight: 40, reps: 10 },
        ],
      },
    ],
  },
  {
    id: 'routine_legs_a',
    name: 'Legs A (Quads, Hamstrings & Calves)',
    folder: 'Push Pull Legs',
    notes: 'High-intensity quad loading and hamstring curl.',
    exercises: [
      {
        exerciseId: 'ex_squat_barbell',
        exerciseName: 'Squat (Barbell)',
        category: 'Legs',
        defaultSets: [
          { type: 'warmup', weight: 135, reps: 10 },
          { type: 'normal', weight: 225, reps: 8 },
          { type: 'normal', weight: 275, reps: 6 },
          { type: 'normal', weight: 315, reps: 5 },
        ],
      },
      {
        exerciseId: 'ex_romanian_deadlift_barbell',
        exerciseName: 'Romanian Deadlift (Barbell)',
        category: 'Legs',
        defaultSets: [
          { type: 'normal', weight: 185, reps: 10 },
          { type: 'normal', weight: 205, reps: 8 },
          { type: 'normal', weight: 225, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_leg_press',
        exerciseName: 'Leg Press',
        category: 'Legs',
        defaultSets: [
          { type: 'normal', weight: 360, reps: 12 },
          { type: 'normal', weight: 450, reps: 10 },
          { type: 'normal', weight: 540, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex_standing_calf_raise',
        exerciseName: 'Standing Calf Raise',
        category: 'Legs',
        defaultSets: [
          { type: 'normal', weight: 180, reps: 15 },
          { type: 'normal', weight: 200, reps: 15 },
          { type: 'failure', weight: 200, reps: 20 },
        ],
      },
    ],
  },
];

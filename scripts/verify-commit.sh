#!/usr/bin/env bash
# ========================================================
# IronGrindr Pre-Commit Verification Gate
# Runs: TypeScript check, Unit Tests, Functional Tests, Python syntax, PWA Build
# ========================================================
set -euo pipefail

echo "[1/4] TypeScript type check..."
npm run lint

echo "[2/4] Unit tests..."
npm run test:unit

echo "[3/4] Functional verification tests (SQLite WASM, Projections, Clean State)..."
npm run test:functional

echo "[4/4] Python backend syntax & PWA + WASM production bundle..."
python3 -m py_compile \
  companion/main.py \
  companion/config/database.py \
  companion/domain/models.py \
  companion/domain/outbox_models.py \
  companion/routers/state_router.py \
  companion/services/workout_service.py \
  companion/services/draft_service.py \
  companion/services/analytics_service.py
bash ./scripts/build.sh

echo "✓ All pre-commit verification checks passed!"

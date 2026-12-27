#!/usr/bin/env bash
# Installs IronGrindr pre-commit verification hook into .git/hooks/pre-commit
set -euo pipefail

if [ ! -d ".git" ]; then
  echo "No .git directory found. Initialize git first (git init), then re-run this script."
  exit 1
fi

mkdir -p .git/hooks
cat <<'EOF' > .git/hooks/pre-commit
#!/usr/bin/env bash
set -e
echo "Running IronGrindr pre-commit verification..."
npm run test:commit
EOF

chmod +x .git/hooks/pre-commit scripts/verify-commit.sh
echo "✓ Installed .git/hooks/pre-commit -> runs 'npm run test:commit' on every commit."

#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Auto-detect JDK 26 if not already on PATH
if [[ -x "$HOME/pack/jdk-26/bin/java" ]]; then
  export JAVA_HOME="$HOME/pack/jdk-26"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

if ! command -v java >/dev/null 2>&1; then
  echo "Java not found on PATH. Falling back to Docker Compose..."
  exec docker compose -f "$ROOT_DIR/docker-compose.yml" up --build
fi

echo "Using Java: $(java -version 2>&1 | head -n 1)"

cleanup() {
  echo "Stopping Fincz-Track..."
  [[ -n "${BACKEND_PID:-}" ]] && kill "$BACKEND_PID" 2>/dev/null || true
  [[ -n "${FRONTEND_PID:-}" ]] && kill "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting Backend (Spring Boot 4 Modular Monolith on :8080)..."
(cd "$ROOT_DIR/backend" && ./mvnw spring-boot:run) &
BACKEND_PID=$!

echo "Starting Frontend (React 19 + Vite on :5173)..."
(cd "$ROOT_DIR/frontend" && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "Fincz-Track is starting!"
echo "  Frontend : http://localhost:5173"
echo "  Backend  : http://localhost:8080/api"
echo "  Swagger  : http://localhost:8080/api/swagger-ui.html"
echo ""

wait

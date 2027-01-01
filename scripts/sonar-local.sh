#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

RUN_SERVER=false
if [[ "${1:-}" == "--server" ]]; then
  RUN_SERVER=true
fi

echo "==> [1/4] Secret scan"
node scripts/check-secrets.mjs --all

echo "==> [2/4] Frontend lint, typecheck & coverage"
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test:coverage

echo "==> [3/4] Backend Spotless, Checkstyle, Tests & JaCoCo"
(
  cd backend
  if [[ -z "${JAVA_HOME:-}" && -d "$HOME/pack/jdk-27" ]]; then
    export JAVA_HOME="$HOME/pack/jdk-27"
  fi
  ./mvnw spotless:check checkstyle:check test jacoco:report dependency:copy-dependencies -DoutputDirectory=target/dependency
)

echo "==> [4/4] Local Sonar New-Code Coverage Gate (>= 80%)"
node scripts/check-new-coverage.mjs

if [[ "$RUN_SERVER" == "true" ]]; then
  echo "==> [SonarQube Server] Checking local SonarQube container on http://localhost:9000"
  if ! curl -sf "http://localhost:9000/api/system/status" >/dev/null 2>&1; then
    echo "Starting local SonarQube via docker-compose.sonar.yml..."
    docker compose -f docker-compose.sonar.yml up -d
    echo "Waiting for SonarQube to become UP (first boot can take ~60s)..."
    SONAR_UP=false
    for _ in $(seq 1 40); do
      if curl -sf "http://localhost:9000/api/system/status" | grep -q '"status":"UP"'; then
        SONAR_UP=true
        break
      fi
      if [[ "$(docker inspect -f '{{.State.Running}}' fincz-sonarqube 2>/dev/null || echo false)" != "true" ]]; then
        break
      fi
      sleep 3
    done

    if [[ "$SONAR_UP" != "true" ]]; then
      echo "ERROR: SonarQube failed to start. Recent container logs:"
      docker logs fincz-sonarqube --tail 25 || true
      exit 1
    fi
  fi

  if [[ -z "${SONAR_LOCAL_TOKEN:-}" ]]; then
    echo "Note: Set SONAR_LOCAL_TOKEN (generated at http://localhost:9000 -> My Account -> Security) to run sonar-scanner."
    echo "SonarQube UI is available at: http://localhost:9000 (default login: admin / admin)"
    exit 0
  fi

  echo "Running sonarsource/sonar-scanner-cli against http://localhost:9000..."
  docker run --rm --network host \
    -v "$ROOT_DIR:/usr/src" \
    -w /usr/src \
    sonarsource/sonar-scanner-cli \
    -Dsonar.host.url=http://localhost:9000 \
    -Dsonar.token="$SONAR_LOCAL_TOKEN"
fi

.PHONY: up down logs test lint security-scan sonar-local sonar-server build dev

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

dev:
	./start.sh

lint:
	cd backend && ./mvnw spotless:check checkstyle:check
	cd frontend && npm run lint && npm run format:check

test:
	cd backend && ./mvnw spotless:check verify
	cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build

security-scan:
	node scripts/check-secrets.mjs --all
	docker run --rm -v "$(PWD):/workspace" aquasec/trivy:latest fs --scanners vuln,misconfig --severity CRITICAL,HIGH /workspace

sonar-local:
	npm run sonar:local

sonar-server:
	npm run sonar:server

build:
	docker compose build

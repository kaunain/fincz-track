.PHONY: up down logs test build dev

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

dev:
	./start.sh

test:
	cd backend && ./mvnw test
	cd frontend && npm run typecheck && npm run build

build:
	docker compose build

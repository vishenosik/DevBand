# DevBand

Self-hosted Vue 3 web UI for monitoring services in realtime. Point it at your own API gateway.

The backend lives in a separate repository: [DevBand-API-Gateway](https://github.com/vishenosik/DevBand-API-Gateway).

## Development

```bash
cp .env.example .env
task dev
```

Set `VITE_API_GATEWAY_URL` in `.env` to point the Vite dev proxy at the API gateway (default: `http://localhost:8080`).

Login settings come from `GET /api/service/auth` on the gateway (`AUTH_PROVIDER`: `keycloak`, `zitadel`, or `disabled`). The SPA does not read identity-provider env vars directly. An empty `provider` in that response, `AUTH_PROVIDER=disabled`, or an unset provider URL on the gateway turns login off.

## Self-host with Docker

The frontend is served by nginx inside a Docker container on port **8080**. API and WebSocket requests are proxied to the API gateway using `API_GATEWAY_URL`.

```bash
cp deploy/.env.example deploy/.env
# Edit API_GATEWAY_URL so it reaches your gateway from the container.
docker compose -f deploy/prod.compose.yml up -d
```

Or build and run locally:

```bash
task container:run
```

By default the compose file uses a project-local network and `host.docker.internal` so you can reach a gateway on the host. Set `API_GATEWAY_URL` to a Docker service URL (for example `http://app:8080`) if the gateway runs in the same or a shared Compose network.

Published images: `ghcr.io/vishenosik/devband`.

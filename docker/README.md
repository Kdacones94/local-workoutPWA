# Docker files

Optional container builds live here. The installed PWA does not need Docker.

Build from the project root so the image can copy source, `conf/`, and packaging files:

```bash
docker build -f docker/Dockerfile -t irongrindr-pwa:latest .
docker build -f docker/Dockerfile.api -t irongrindr-api:latest .
docker compose -f docker/docker-compose.yml up -d --build
```

Or use the helper:

```bash
./scripts/deploy.sh docker
./scripts/deploy.sh compose
```

# ElectraHub · API & batch server

Backend for **[ElectraHub](https://electrahub.store)**, a marketplace for buying and selling electronics across
South Korea, available in English, Korean and Russian.

**Live:** [electrahub.store](https://electrahub.store) · **Frontend:** [shox17/ElectraHub-Client](https://github.com/shox17/ElectraHub-Client)

---

## Architecture

A NestJS monorepo with two deployable apps that share one MongoDB database:

| App | What it does |
| --- | --- |
| `apps/nestar-api` | GraphQL API (Apollo) for the storefront, shops, community and admin, plus a WebSocket gateway for real-time chat and notifications. |
| `apps/nestar-batch` | Scheduled jobs (`@nestjs/schedule`) that run nightly at 01:00: reset rankings, then recompute **top products** and **top shops** (rank = likes × 2 + views, computed with a MongoDB aggregation and applied in one `bulkWrite`). |

```
Next.js client ──GraphQL / WebSocket──▶ nestar-api ──▶ MongoDB ◀── nestar-batch (nightly cron)
```

### Domain modules (`apps/nestar-api/src/components`)

`auth` · `member` · `product` · `order` · `board-article` (community) · `comment` · `like` · `follow` · `view` · `notice` · `notification`

### Highlights

- **GraphQL API** with code-first schemas, a custom JSON scalar and file uploads (`graphql-upload`).
- **Authentication** with JWT access and refresh tokens; passwords hashed with bcrypt.
- **Validation** of every input with `class-validator` / `class-transformer` DTOs.
- **Real-time** chat and notifications over WebSocket.
- **Separate batch process**, so heavy ranking jobs never slow down API requests.
- **Dockerised**: one image per app, health checks, and `docker compose` for both services.

## Tech stack

TypeScript · NestJS · GraphQL (Apollo) · MongoDB / Mongoose · JWT · WebSocket · Docker

## Getting started

```bash
npm install
# create a .env file with the variables below
npm run start:dev        # API
npm run start:dev:batch  # batch jobs
```

| Variable | Purpose |
| --- | --- |
| `MONGO_DEV`, `MONGO_PROD` | MongoDB connection strings |
| `PORT_API`, `PORT_BATCH` | Ports for the two apps |
| `SECRET_TOKEN` | Signing secret |
| `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRES_IN` | Access token settings |
| `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRES_IN` | Refresh token settings |

### Docker

```bash
docker compose up -d --build   # API on http://localhost:4000, plus the batch worker
```

`deploy.sh` rebuilds and restarts both containers on the server.

## Author

**Shokhrukh (John) Ochilov**, software engineer · [shokh.dev](https://shokh.dev) · [LinkedIn](https://www.linkedin.com/in/shokhrukh-ochilov/)

# Duesly backend

NestJS API with MongoDB for the Duesly mobile app (the `split-app-mobile` repository).

## Run

```bash
npm install --legacy-peer-deps   # plain `npm install` hits an npm bug here
cp .env.example .env             # then set JWT_SECRET
npm run db                       # development MongoDB, in its own terminal
npm run start:dev                # API on http://localhost:3000
```

`npm run db` downloads a MongoDB server into `node_modules` the first time and keeps
data in `.mongo-data/`. To use another database, set `MONGODB_URI` and skip it.

## Checks

```bash
npm test        # API tests, on a throwaway database
npm run lint
npm run build
```

## API

Send `Authorization: Bearer <accessToken>` on everything except `/auth/*` and `/health`.
Amounts are integers in paise. Record ids are chosen by the client, so a retried
`POST` adds nothing twice.

| Route | Does |
| --- | --- |
| `POST /auth/register` | `{email, password, name}`, returns `{accessToken, user}` |
| `POST /auth/login` | `{email, password}`, returns `{accessToken, user}` |
| `GET /me`, `PATCH /me` | Profile; change `{name}` and/or `{avatar}` |
| `GET /data` | All your groups, expenses and payments |
| `DELETE /data` | Delete all of them |
| `PUT /groups/:id` | Create or replace `{name, icon, members}` |
| `DELETE /groups/:id` | Delete the group with its expenses and payments |
| `POST /expenses`, `DELETE /expenses/:id` | Add or delete an expense |
| `PUT /expenses/:id` | Edit an expense (same body as adding; the group can't change) |
| `POST /payments`, `DELETE /payments/:id` | Add or delete a payment |

## Before putting it online

- Serve it over HTTPS and set `CORS_ORIGIN`.
- Use a real MongoDB and a new `JWT_SECRET`.
- Tokens last 30 days and can't be revoked one by one; signing out only forgets the
  token on that device. There is no password reset.

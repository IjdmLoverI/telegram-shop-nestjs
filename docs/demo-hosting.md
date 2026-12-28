# Hosting the public demo

**Run:** `docker compose up -d --build` with this `.env`:

```
DEMO_MODE=true
PUBLIC_URL=https://demo.example.com
TRUST_PROXY=1
```

Or run the image from the `Dockerfile` on any hosting with a PostgreSQL database and set
`DATABASE_URL` too. The app listens on `PORT` (8080 by default).

**Health check:** `GET /healthz` answers 200 when the app and its database work.

| Variable           | Default                 |                                                        |
| ------------------ | ----------------------- | ------------------------------------------------------ |
| `DEMO_MODE`        | `true` in Compose       | made-up products, stand-ins for every outside service  |
| `PUBLIC_URL`       | `http://localhost:3400` | the address in the visitor's browser                   |
| `TRUST_PROXY`      | `0`                     | how many proxies are in front, for correct rate limits |
| `DEMO_RESET_HOURS` | `6`                     | how often orders, names and edits are wiped            |
| `SESSION_SECRET`   | random at every start   | set it to keep sessions over a restart                 |
| `ASSISTANT`        | on                      | `off` hides the assistant                              |

**Safe for strangers:**

- Keys in the environment are ignored in demo mode, and every request to monobank, KeyCRM, Nova
  Poshta and Telegram goes to a stand-in inside the app. No bill can grow.
- The admin login is public (`owner` / `demo`), so everything is wiped at the start and every six
  hours. The checkout asks people not to enter real data and is filled in with a made-up person.
- Visitors cannot put their own picture links into the shop.
- The stand-in bank sends webhooks and customers only to this shop, whatever address a request names.
- Requests, orders, logins and questions are rate-limited per person or address.

The database remembers whether it belongs to a demo or to a real shop, and the app does not start in
the other mode. A demo can never wipe real orders.

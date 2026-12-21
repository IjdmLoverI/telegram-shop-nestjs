# From the demo to a real shop

You need a server with Docker, a domain with HTTPS, and accounts at Telegram, monobank acquiring
and KeyCRM. Nova Poshta's branch search needs no account.

1. **Bot.** Create one with [@BotFather](https://t.me/BotFather) and copy the token.
2. **Settings.** `cp .env.example .env` and fill in the first block. The app names every missing
   value when it starts. Set `TELEGRAM_OWNER_CHAT_ID=0` for now.
3. **HTTPS.** Point a reverse proxy at `127.0.0.1:3400`. With Caddy this is the whole config:

   ```
   shop.example.com {
     reverse_proxy 127.0.0.1:3400
   }
   ```

4. **Start.** If you tried the demo on this server, remove its data first: `docker compose down -v`.
   Then `docker compose up -d --build`. The app connects the bot itself: the webhook and the
   button that opens the shop.
5. **Owner's chat.** Send `/id` to the bot, put the number into `TELEGRAM_OWNER_CHAT_ID` and run
   `docker compose up -d` again.
6. **KeyCRM.** Create a source for the shop (Settings, Sources) and put its id into
   `KEYCRM_SOURCE_ID`. With `KEYCRM_DELIVERY_SERVICE_ID` set, KeyCRM links the exact branch.
7. **Products.** Open `/admin` and add products with sizes, colours and stock. The SKU must be the
   same as in KeyCRM. Until a product has a photo link, the shop shows a drawing.
8. **Try it.** monobank gives a test token at [api.monobank.ua](https://api.monobank.ua): place an
   order, pay it, find it in KeyCRM. Then switch to the real token.

The size chart is in `api/migrations/0001_size_chart.sql`; change the `size_chart` table if your
sizes differ. The texts of the shop are in `web/src/shop/texts.ts`, the return policy and other
answers of the assistant in `api/src/assistant/answers.ts`.

Back up the database: `docker compose exec db pg_dump -U shop shop > backup.sql`.

## What was not checked with real accounts

The adapters follow the official docs of [monobank](https://monobank.ua/api-docs/acquiring),
[KeyCRM](https://docs.keycrm.app) and [Telegram](https://core.telegram.org/bots/webapps), and the
signature check passes monobank's own example. City and branch search was compared with live answers
of Nova Poshta. Real payments, a real KeyCRM account and a live bot have not been tried yet, so do
step 8 before opening.

# Telegram shop on NestJS

A shop that lives inside Telegram, for small Ukrainian stores: the customer picks a size and a colour,
chooses a Nova Poshta branch, pays by card or on delivery and gets the order status in the chat. The
owner runs it from a simple web admin, and every order lands in KeyCRM once, never twice.

This is my own demo project. The shop "Veretentse", its products and its customers are made up, and
the drawings are mine.

| Catalogue                                       | Order                                          | Owner's admin                                |
| ----------------------------------------------- | ---------------------------------------------- | -------------------------------------------- |
| ![Catalogue on a phone](docs/img/catalogue.png) | ![A paid order on a phone](docs/img/order.png) | ![An order in the admin](docs/img/admin.png) |

## What works

Covered by 78 unit and integration tests against a real PostgreSQL and by browser tests on a desktop
and a phone:

- catalogue, stock and orders: the last piece is sold once, even to ten people at the same time
- payment through monobank or on delivery; unpaid orders give their items back after 30 minutes
- Nova Poshta search for cities, branches and parcel lockers
- every accepted order goes to KeyCRM once, even when the CRM's answer is lost
- the Telegram bot: order updates for the customer and new orders for the owner
- an assistant for sizes, stock and delivery whose facts come only from the database
- the storefront and the owner's admin, in Ukrainian and English, light and dark, checked at 13 window
  sizes from 320 to 1920 px

## What is simulated

In the demo, monobank, KeyCRM, Nova Poshta, Telegram and the assistant's model are replaced by local
stand-ins, so no keys are needed and no money moves. The adapters for the real services follow the
official docs but have not run with real accounts yet;
[From the demo to a real shop](docs/real-shop.md) says what to check first.

## Try it

You need only Docker.

```
docker compose up
```

- Shop: <http://localhost:3400>
- Admin: <http://localhost:3400/admin>, login `owner`, password `demo`
- What the bot and the CRM have received: <http://localhost:3400/demo>

## How it is built

NestJS 12 and TypeScript, PostgreSQL 17 with Drizzle, a GraphQL API for the admin, grammY for the bot,
React 19 with Vite and Tailwind.

[How it works](docs/how-it-works.md) explains the life of an order, payments, the "once in the CRM"
part and the assistant.

[MIT](LICENSE)

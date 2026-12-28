# How it works

```
Telegram Mini App ── REST ──┐
                            ├── NestJS ── PostgreSQL
Owner's admin ── GraphQL ───┘     │
                                  ├── Nova Poshta   cities and branches
                                  ├── monobank      invoices, signed webhooks
                                  ├── KeyCRM        accepted orders        ┐ through
                                  └── Telegram bot  messages to people     ┘ the outbox
```

One process serves the API, the storefront and the admin. Background work runs in the same
process, and several copies can run side by side: the outbox takes each row with
`FOR UPDATE SKIP LOCKED`, and the job that closes unpaid orders locks an order and checks its status
again before it gives the items back.

## An order

| Status            | How it gets there                                                | Stock                                       |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------- |
| `pending_payment` | card chosen at checkout                                          | pieces are held (`reserved`) for 30 minutes |
| `accepted`        | monobank confirms the payment, or cash on delivery is chosen     | pieces leave the stock                      |
| `shipped`         | the owner enters the waybill number                              |                                             |
| `completed`       | the owner marks the parcel as received                           |                                             |
| `expired`         | nobody paid in time                                              | held pieces go back                         |
| `cancelled`       | the customer cancels before paying, or the owner before shipping | pieces go back                              |

- The last piece cannot be sold twice: the check and the change are one SQL statement per variant,
  and the database refuses `reserved > stock`.
- A double tap makes one order: the storefront sends an idempotency key, unique per customer.
- The customer confirms a total. If a price has changed since, the server refuses and shows the
  new one.
- Before an unpaid order is closed, its invoice is checked and closed at monobank. Money that was
  already on its way wins over the timer.

## Payments

`POST /api/payments/monobank/webhook` accepts only bodies with a valid ECDSA signature (`X-Sign`),
checked against monobank's public key. The test uses the example from monobank's own docs.
Webhooks may repeat or arrive in the wrong order, so the newest `modifiedDate` wins. monobank does
not send one for an expired invoice, and any webhook can be lost, so the order page and the
expiry job also ask for the status.

If money arrives for an order that is already closed, the shop tries to take the pieces again. If
they are gone, the owner gets a message and decides: refund or replacement.

## Once in the CRM

KeyCRM's docs do not promise to refuse a second order with the same number, so the shop takes care
of it:

1. The order and its row in the `outbox` table are saved in one transaction. `dedupe_key` is unique.
2. A worker takes the row and counts the attempt **before** the request.
3. From the second attempt on, it first asks KeyCRM for an order with our number
   (`filter[source_uuid]`). If the earlier request had worked and only its answer was lost, the
   existing order is used.
4. Network errors and 5xx answers are retried with growing pauses, up to 12 times. A refusal (422)
   stops at once: the owner gets a message and a "Send again" button.

What remains: if KeyCRM took longer than the pause between attempts (30 seconds or more) to show an
order it had accepted, a second one could appear.

An order cancelled before it reached KeyCRM is not sent. One that is already there is not cancelled
there: the admin shows its number and asks the owner to cancel it in KeyCRM by hand.

Messages to Telegram go through the same table, but without step 3: after a crash in the middle a
message can come twice.

## The assistant

The model does one thing: it sorts the question into a fixed form (topic, garment, size, height,
weight, chest). The form has no field for a price, a stock count or a ready answer. The server then
writes the answer from the database and fixed texts. So the assistant cannot invent a price, and
nothing in it can create or change an order, whatever the question says.

In the demo a small keyword reader takes the model's place. For a real shop set
`ASSISTANT=claude` and a key. `ASSISTANT_DAILY_LIMIT` caps the number of questions a day for the
whole shop.

## Who may do what

- Customers: Telegram signs the data the Mini App starts with; the server checks the signature and
  its age, then gives a session for a day.
- The owner: one login from `.env`, an `HttpOnly`, `SameSite=Strict` cookie, at most 10 attempts a
  minute. `/graphql` answers 401 without it before a query is read.
- Telegram's webhook must carry the secret token.

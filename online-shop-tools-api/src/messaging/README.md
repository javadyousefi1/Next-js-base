# Messaging (transactional outbox + RabbitMQ)

Reliable background work for any feature. A message is written in the same
database transaction as the data it is about, then delivered to a handler at
least once, even across deploys and PostgreSQL, RabbitMQ or storage outages.

## Files

| File                          | What it contains                                                         |
| ----------------------------- | ------------------------------------------------------------------------ |
| `outbox.ts`                   | Everything on the `outbox_events` table: enqueue, publish due, clean up  |
| `rabbitmq.service.ts`         | Everything on RabbitMQ: connect with backoff, confirmed publish, consume |
| `messaging-worker.service.ts` | Runs it: timers, handlers, ack/requeue/park decisions, shutdown          |
| `messaging.module.ts`         | Nest wiring                                                              |

## Flow

```
API process                       PostgreSQL            Worker process (MessagingWorker)
───────────                       ──────────            ───────────────────────────────
feature transaction ──INSERT──▶  outbox_events  ──▶  every second: publishDueMessages()
  enqueueMessage()                                     → RabbitMq.publish (waits for confirm)
                                                       → row marked published
                                                                   │
                                                     RabbitMQ queue <name>
                                                                   │
                                                     deliver(): handler.parse → handler.handle
                                                       ok                → ack
                                                       database outage   → requeue + pause
                                                       first failure     → requeue after 5 s
                                                       second failure    → park
                                                       invalid payload   → park in <name>.parked
```

## Add a consumer

1. Enqueue in the transaction that writes the data:

   ```ts
   await this.db.transaction(async (tx) => {
     await tx.update(Order, id, { status: "paid" });
     await enqueueMessage(tx, "order.paid.v1", { orderId: id }, { source: "orders.pay" });
   });
   ```

2. Write a handler and register it:

   ```ts
   @Injectable()
   export class OrderPaidHandler implements MessageHandler<{ orderId: string }>, OnModuleInit {
     readonly queue = "order.paid.v1";

     constructor(private readonly worker: MessagingWorker) {}

     onModuleInit() {
       this.worker.register(this);
     }

     parse(payload: unknown) {
       const { orderId } = (payload ?? {}) as { orderId?: unknown };
       return typeof orderId === "string" ? { orderId } : undefined;
     }

     async handle({ orderId }: { orderId: string }) {
       // Idempotent: a second copy must not repeat the side effect.
     }
   }
   ```

3. Import `MessagingModule` in the feature's worker module and add the handler
   to its providers. `CatalogJobHandler` is the reference.

## Rules for handlers

- **Idempotent.** Delivery is at least once. Check the current state in the
  database before acting and write the result in a transaction that locks the
  row (see `CatalogProcessor`).
- **No ordering.** Up to `concurrency` (default 10) messages of a queue run at
  once per worker, and requeued messages go to the back.
- **Business retries are yours.** To retry later, enqueue a new message with
  `delaySeconds` in the transaction that records the attempt. Throw only for
  unexpected failures.
- **Version incompatible payloads** with a new queue name (`.v2`).

## Operations

- Parked messages wait in `<name>.parked` with an `x-parked-reason` header.
  Features recover their own state from the database (see `CatalogReconciler`),
  so parked copies can be purged after inspection.
- `/health` reports `queue: down` while the worker is disconnected or paused.
- Tests: `test/messaging.test.ts` (decisions) and
  `test/messaging.integration.test.ts` (outbox to handler on PostgreSQL with an
  in-memory broker in `test/support/fake-broker.ts`).

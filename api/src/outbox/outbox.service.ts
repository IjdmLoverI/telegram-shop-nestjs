import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { HttpError } from '../common/http.js';
import { Config } from '../config.js';
import { DB, type Database, type Transaction } from '../db/db.js';
import { OUTBOX_KINDS, type OutboxKind, outbox } from '../db/schema.js';

export type OutboxRow = typeof outbox.$inferSelect;

/** Longer than any request timeout, so two workers never hold the same row. */
const LEASE_SECONDS = 60;
const MAX_ATTEMPTS = 12;
const MAX_PAUSE_SECONDS = 3600;
const POLL_MS = 1000;

export interface OutboxHandler {
  deliver(row: OutboxRow): Promise<void>;
  /** Called once, when the delivery is given up. */
  failed?(row: OutboxRow, reason: string): Promise<void>;
}

/** This particular delivery can never succeed. */
export class PermanentError extends Error {}

/**
 * Sends orders to the CRM and messages to Telegram after the database has committed.
 * A crash or an outage only delays a row: it stays here until it is delivered or given up.
 */
@Injectable()
export class OutboxService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(OutboxService.name);
  private readonly handlers = new Map<OutboxKind, OutboxHandler>();
  private readonly loops: Promise<void>[] = [];
  private stopped = false;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
  ) {}

  register(kind: OutboxKind, handler: OutboxHandler): void {
    this.handlers.set(kind, handler);
  }

  async add(
    tx: Transaction | Database,
    row: { kind: OutboxKind; key: string; orderId?: string; payload?: Record<string, unknown> },
  ): Promise<void> {
    await tx
      .insert(outbox)
      .values({
        kind: row.kind,
        dedupeKey: row.key,
        orderId: row.orderId ?? null,
        payload: row.payload ?? {},
      })
      .onConflictDoNothing();
  }

  /** The owner pressed "send again" after fixing the cause. */
  async retry(kind: OutboxKind, orderId: string): Promise<boolean> {
    const rows = await this.db
      .update(outbox)
      .set({ status: 'pending', runAt: sql`now()` })
      .where(and(eq(outbox.kind, kind), eq(outbox.orderId, orderId), eq(outbox.status, 'failed')))
      .returning({ id: outbox.id });
    return rows.length > 0;
  }

  onApplicationBootstrap(): void {
    // One loop per kind: a slow CRM must not hold back messages to customers.
    for (const kind of OUTBOX_KINDS) this.loops.push(this.loop(kind));
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    await Promise.all(this.loops);
  }

  private async loop(kind: OutboxKind): Promise<void> {
    while (!this.stopped) {
      const worked = await this.runOne(kind).catch((error: unknown) => {
        this.logger.error(`Outbox ${kind}: ${String(error)}`);
        return false;
      });
      if (!worked) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
  }

  /** Takes one due row and delivers it. False when there is nothing to do. */
  async runOne(kind: OutboxKind): Promise<boolean> {
    const handler = this.handlers.get(kind);
    if (!handler) return false;

    // The attempt is counted before the call, so a crash in the middle still leaves a trace.
    const [row] = await this.db
      .update(outbox)
      .set({
        attempts: sql`${outbox.attempts} + 1`,
        runAt: sql`now() + make_interval(secs => ${LEASE_SECONDS})`,
      })
      .where(
        eq(
          outbox.id,
          sql`(select id from ${outbox} where status = 'pending' and kind = ${kind} and run_at <= now()
               order by run_at limit 1 for update skip locked)`,
        ),
      )
      .returning();
    if (!row) return false;

    try {
      await handler.deliver(row);
      await this.finish(row, { status: 'done', lastError: null });
    } catch (error) {
      await this.postpone(row, handler, error);
    }
    return true;
  }

  private async postpone(row: OutboxRow, handler: OutboxHandler, error: unknown): Promise<void> {
    const reason = error instanceof Error ? error.message : String(error);
    const permanent =
      error instanceof PermanentError || (error instanceof HttpError && error.permanent);
    this.logger.warn(`${row.kind} attempt ${row.attempts} failed: ${reason}`);
    if (permanent || row.attempts >= MAX_ATTEMPTS) {
      await this.finish(row, { status: 'failed', lastError: reason });
      await handler.failed?.(row, reason);
      return;
    }
    const pause = Math.min(this.config.retrySeconds * 2 ** (row.attempts - 1), MAX_PAUSE_SECONDS);
    await this.finish(row, {
      lastError: reason,
      runAt: sql`now() + make_interval(secs => ${pause})`,
    });
  }

  private async finish(row: OutboxRow, values: Record<string, unknown>): Promise<void> {
    await this.db.update(outbox).set(values).where(eq(outbox.id, row.id));
  }
}

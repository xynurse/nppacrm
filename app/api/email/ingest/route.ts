import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { auditInsert, auditRows } from "@/lib/audit";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import {
  filterUnseenGmailIds,
  getConnectionByToken,
  listKnownContacts,
} from "@/lib/db/queries/email-inbox";
import { emailConnections, inboxEmails, notifications } from "@/lib/db/schema";
import { matchMessage } from "@/lib/email/match";
import { createNotification } from "@/lib/notifications";
import { ingestRequestSchema, type IngestMessage } from "@/lib/schemas/email-inbox";

/**
 * Push endpoint for the Gmail sync script (`lib/email/apps-script.ts`).
 * An API route rather than a Server Action because the caller is Google.
 * Auth is the connection's own bearer token.
 */
export async function POST(req: Request) {
  const token = /^Bearer ([A-Za-z0-9_-]{20,128})$/u.exec(
    req.headers.get("authorization") ?? "",
  )?.[1];
  if (!token) return fail(401, "Unauthorized");

  try {
    const connection = await getConnectionByToken(token);
    if (!connection) return fail(401, "Unauthorized");

    const parsed = ingestRequestSchema.safeParse(
      await req.json().catch(() => null),
    );
    if (!parsed.success) return fail(400, "Invalid request");
    const data = parsed.data;

    switch (data.action) {
      case "addresses": {
        await db
          .update(emailConnections)
          .set({ lastSyncAt: new Date(), mailbox: data.mailbox })
          .where(eq(emailConnections.id, connection.id));
        const known = await listKnownContacts();
        // Never treat the owner's own address as a sponsor.
        known.delete(data.mailbox.trim().toLowerCase());
        return NextResponse.json({ addresses: [...known.keys()] });
      }
      case "unseen":
        return NextResponse.json({
          ids: await filterUnseenGmailIds(connection.userId, data.ids),
        });
      case "messages":
        return NextResponse.json(await store(connection, data.messages));
    }
  } catch (err) {
    if (isUndefinedTableError(err)) {
      return fail(503, "Email inbox migration has not been applied");
    }
    throw err;
  }
}

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

async function store(
  connection: { id: string; userId: string },
  messages: IngestMessage[],
): Promise<{ stored: number; skipped: number }> {
  const known = await listKnownContacts();
  const matched = messages.flatMap((m) => matchMessage(m, known) ?? []);
  if (matched.length === 0) return { stored: 0, skipped: messages.length };

  const inserted = await db
    .insert(inboxEmails)
    .values(matched.map((m) => ({ ...m, userId: connection.userId })))
    .onConflictDoNothing()
    .returning({ id: inboxEmails.id, direction: inboxEmails.direction });

  if (inserted.length > 0) {
    await auditInsert(
      await auditRows({
        userId: connection.userId,
        action: "email.ingest",
        entityType: "emailConnection",
        entityId: connection.id,
        changes: { count: inserted.length },
      }),
    );
  }
  if (inserted.some((r) => r.direction === "inbound")) {
    await notifyOwner(connection.userId);
  }
  return {
    stored: inserted.length,
    skipped: messages.length - inserted.length,
  };
}

/** One unread nudge at a time, however many batches a sync sends. */
async function notifyOwner(userId: string) {
  const [unread] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.type, "email_inbox"),
        isNull(notifications.readAt),
      ),
    )
    .limit(1);
  if (unread) return;
  await createNotification({
    userId,
    type: "email_inbox",
    title: "New sponsor email to review",
    href: "/admin/inbox",
  });
}

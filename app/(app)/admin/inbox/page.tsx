import { requireAdmin } from "@/lib/auth";
import { isUndefinedTableError } from "@/lib/db/errors";
import {
  getEmailConnection,
  listPendingEmails,
} from "@/lib/db/queries/email-inbox";
import { GmailConnect } from "@/components/inbox/gmail-connect";
import { InboxList } from "@/components/inbox/inbox-list";

export default async function InboxPage() {
  const session = await requireAdmin();

  let data;
  try {
    data = await Promise.all([
      getEmailConnection(session.user.id),
      listPendingEmails(session.user.id),
    ]);
  } catch (err) {
    if (!isUndefinedTableError(err)) throw err;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-xl font-semibold tracking-tight text-zinc-900">
          Email inbox
        </h1>
        <p className="text-sm text-zinc-500">
          Emails with sponsor contacts, waiting for your review. Only you can
          see them until you log them.
        </p>
      </div>
      {data ? (
        <>
          <GmailConnect connection={data[0]} />
          <InboxList emails={data[1]} connected={!!data[0]} />
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-8 text-center text-sm text-zinc-500">
          The inbox isn&apos;t set up yet. Apply database migration 0019 to turn
          it on.
        </p>
      )}
    </div>
  );
}

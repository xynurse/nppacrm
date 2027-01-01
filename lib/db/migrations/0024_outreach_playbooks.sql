CREATE TABLE outreach_playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  steps jsonb NOT NULL,
  archived_at timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX outreach_playbooks_event_name ON outreach_playbooks(event_id, lower(name)) WHERE archived_at IS NULL;

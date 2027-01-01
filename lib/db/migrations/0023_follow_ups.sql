CREATE TABLE follow_up_rules (
  event_id uuid PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  delay_days integer NOT NULL DEFAULT 14 CHECK (delay_days IN (7,14,30)),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
-- Retain claims even after a task is completed or deleted. A new contact or
-- newly scheduled action creates a new opportunity for a reminder.
CREATE TABLE follow_up_claims (
  event_company_id uuid NOT NULL REFERENCES event_companies(id) ON DELETE CASCADE,
  trigger_kind text NOT NULL,
  trigger_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_company_id, trigger_kind, trigger_at)
);

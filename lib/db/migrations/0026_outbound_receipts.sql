CREATE TABLE outbound_receipts (
 id uuid PRIMARY KEY,
 event_company_id uuid NOT NULL REFERENCES event_companies(id) ON DELETE CASCADE,
 contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
 user_id uuid REFERENCES users(id) ON DELETE SET NULL,
 status text NOT NULL DEFAULT 'pending',
 provider_id text,
 created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX outbound_receipts_company_idx ON outbound_receipts(event_company_id,created_at);

CREATE TABLE proposal_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_company_id uuid NOT NULL REFERENCES event_companies(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 destination text NOT NULL,
 valid_until date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 open_count integer NOT NULL DEFAULT 0,
 first_opened_at timestamptz,
 last_opened_at timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX proposal_links_current ON proposal_links(event_company_id) WHERE revoked_at IS NULL;

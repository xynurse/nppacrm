CREATE TABLE representative_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 link_id uuid NOT NULL UNIQUE REFERENCES sponsor_portal_links(id) ON DELETE CASCADE,
 names text NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now()
);

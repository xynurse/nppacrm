CREATE TABLE "sponsor_scores" (
  "event_company_id" uuid PRIMARY KEY REFERENCES "event_companies"("id") ON DELETE CASCADE,
  "ratings" jsonb NOT NULL,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone DEFAULT now() NOT NULL
);

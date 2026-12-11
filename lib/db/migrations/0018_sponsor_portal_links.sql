-- Sponsor self-service magic links (post-commit portal).
-- Apply with `pnpm db:migrate` on prod before generating/opening links.
CREATE TABLE "sponsor_portal_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_company_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"token_prefix" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"last_accessed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "sponsor_portal_links" ADD CONSTRAINT "sponsor_portal_links_event_company_id_event_companies_id_fk" FOREIGN KEY ("event_company_id") REFERENCES "public"."event_companies"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sponsor_portal_links" ADD CONSTRAINT "sponsor_portal_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "sponsor_portal_links_active_ec_unique" ON "sponsor_portal_links" USING btree ("event_company_id") WHERE "deleted_at" IS NULL AND "revoked_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "sponsor_portal_links_token_hash_unique" ON "sponsor_portal_links" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX "sponsor_portal_links_ec_idx" ON "sponsor_portal_links" USING btree ("event_company_id");
--> statement-breakpoint
CREATE INDEX "sponsor_portal_links_deleted_at_idx" ON "sponsor_portal_links" USING btree ("deleted_at");

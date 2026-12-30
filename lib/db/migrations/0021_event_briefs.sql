-- Sponsor research brief: one draft + one approved per event.
CREATE TABLE "event_briefs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"status" text NOT NULL,
	"content" jsonb NOT NULL,
	"prospectus_id" uuid,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_briefs" ADD CONSTRAINT "event_briefs_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_briefs" ADD CONSTRAINT "event_briefs_prospectus_id_prospectuses_id_fk" FOREIGN KEY ("prospectus_id") REFERENCES "public"."prospectuses"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_briefs" ADD CONSTRAINT "event_briefs_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "event_briefs_event_status_unique" ON "event_briefs" USING btree ("event_id","status");

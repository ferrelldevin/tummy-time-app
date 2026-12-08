CREATE TABLE "study_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"participant_id" uuid NOT NULL,
	"type" text NOT NULL,
	"lesson_id" text,
	"screen" integer,
	"item_id" text,
	"content_version" integer,
	"value" text,
	"phone_time" timestamp with time zone NOT NULL,
	"server_time" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_events_type" CHECK ("study_events"."type" IN ('visit_start', 'visit_end', 'screen_view', 'lesson_start', 'lesson_finish', 'check_answer', 'activity_offered', 'activity_choice', 'activity_how', 'checkin_result', 'log_session', 'pathway_chosen', 'media_action')),
	CONSTRAINT "study_events_lesson_id" CHECK ("study_events"."lesson_id" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("study_events"."lesson_id") <= 64),
	CONSTRAINT "study_events_item_id" CHECK ("study_events"."item_id" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("study_events"."item_id") <= 64),
	CONSTRAINT "study_events_screen" CHECK ("study_events"."screen" BETWEEN 1 AND 12),
	CONSTRAINT "study_events_content_version" CHECK ("study_events"."content_version" BETWEEN 1 AND 9999),
	CONSTRAINT "study_events_value" CHECK ("study_events"."value" ~ '^[a-z0-9.+,-]{1,200}$')
);
--> statement-breakpoint
CREATE TABLE "study_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"consent_version" integer NOT NULL,
	"consented_at" timestamp with time zone NOT NULL,
	"withdrawn_at" timestamp with time zone,
	"relationship" text NOT NULL,
	"first_child" text,
	"children_count" text,
	"infant_age_band" text,
	"born_early_band" text,
	"language" text,
	CONSTRAINT "study_participants_relationship" CHECK ("study_participants"."relationship" IN ('mother', 'father', 'other-parent', 'grandparent', 'other-family', 'other-caregiver')),
	CONSTRAINT "study_participants_first_child" CHECK ("study_participants"."first_child" IN ('yes', 'no', 'prefer-not')),
	CONSTRAINT "study_participants_children_count" CHECK ("study_participants"."children_count" IN ('1', '2', '3-plus')),
	CONSTRAINT "study_participants_infant_age" CHECK ("study_participants"."infant_age_band" IN ('0-1m', '1-2m', '2-4m', '4-6m', '6m-plus')),
	CONSTRAINT "study_participants_born_early" CHECK ("study_participants"."born_early_band" IN ('on-time', '34-36', '28-33', 'before-28', 'not-sure')),
	CONSTRAINT "study_participants_language" CHECK ("study_participants"."language" IN ('en', 'es')),
	CONSTRAINT "study_participants_consent_version" CHECK ("study_participants"."consent_version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "study_events" ADD CONSTRAINT "study_events_participant_id_study_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."study_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_participants" ADD CONSTRAINT "study_participants_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "study_events_participant_id_idx" ON "study_events" USING btree ("participant_id");--> statement-breakpoint
CREATE INDEX "study_participants_account_id_idx" ON "study_participants" USING btree ("account_id");
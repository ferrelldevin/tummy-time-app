CREATE TABLE "caregivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"relationship" text NOT NULL,
	"login_id" uuid,
	"basics_done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "caregivers_display_name_length" CHECK (char_length("caregivers"."display_name") BETWEEN 1 AND 40),
	CONSTRAINT "caregivers_display_name_one_line" CHECK ("caregivers"."display_name" !~ '[[:cntrl:]]'),
	CONSTRAINT "caregivers_display_name_trimmed" CHECK ("caregivers"."display_name" = btrim("caregivers"."display_name")),
	CONSTRAINT "caregivers_relationship" CHECK ("caregivers"."relationship" IN ('mother', 'father', 'other-parent', 'grandparent', 'other-family', 'other-caregiver'))
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "caregiver_id" uuid;--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD COLUMN "caregiver_id" uuid;--> statement-breakpoint
ALTER TABLE "caregivers" ADD CONSTRAINT "caregivers_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "caregivers" ADD CONSTRAINT "caregivers_login_id_logins_id_fk" FOREIGN KEY ("login_id") REFERENCES "public"."logins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "caregivers_account_id_idx" ON "caregivers" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "caregivers_login_id_key" ON "caregivers" USING btree ("login_id");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_caregiver_id_caregivers_id_fk" FOREIGN KEY ("caregiver_id") REFERENCES "public"."caregivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD CONSTRAINT "tummy_logs_caregiver_id_caregivers_id_fk" FOREIGN KEY ("caregiver_id") REFERENCES "public"."caregivers"("id") ON DELETE set null ON UPDATE no action;
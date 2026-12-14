ALTER TYPE "public"."audit_event_type" ADD VALUE 'owner_added';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'password_changed';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'password_reset';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'code_rotated';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'pin_set';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'identity_linked';--> statement-breakpoint
CREATE TABLE "login_identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"login_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"subject_lookup" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "login_identities_provider" CHECK ("login_identities"."provider" IN ('google', 'microsoft')),
	CONSTRAINT "login_identities_subject_lookup_is_hex_sha256" CHECK ("login_identities"."subject_lookup" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "logins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"email_lookup" text,
	"password_hash" text,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "logins_email_lookup_is_hex_sha256" CHECK ("logins"."email_lookup" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "logins_password_hash_is_argon2id" CHECK ("logins"."password_hash" LIKE '$argon2id$%'),
	CONSTRAINT "logins_email_and_password_together" CHECK (("logins"."email_lookup" IS NULL) = ("logins"."password_hash" IS NULL)),
	CONSTRAINT "logins_failed_attempts_range" CHECK ("logins"."failed_attempts" BETWEEN 0 AND 1000)
);
--> statement-breakpoint
CREATE TABLE "password_resets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"login_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_resets_token_hash_is_hex_sha256" CHECK ("password_resets"."token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "password_resets_expires_after_created" CHECK ("password_resets"."expires_at" > "password_resets"."created_at")
);
--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "pin_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "code_encrypted" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "login_id" uuid;--> statement-breakpoint
ALTER TABLE "login_identities" ADD CONSTRAINT "login_identities_login_id_logins_id_fk" FOREIGN KEY ("login_id") REFERENCES "public"."logins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logins" ADD CONSTRAINT "logins_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_login_id_logins_id_fk" FOREIGN KEY ("login_id") REFERENCES "public"."logins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "login_identities_subject_lookup_key" ON "login_identities" USING btree ("subject_lookup");--> statement-breakpoint
CREATE UNIQUE INDEX "login_identities_login_provider_key" ON "login_identities" USING btree ("login_id","provider");--> statement-breakpoint
CREATE UNIQUE INDEX "logins_account_id_key" ON "logins" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "logins_email_lookup_key" ON "logins" USING btree ("email_lookup");--> statement-breakpoint
CREATE UNIQUE INDEX "password_resets_token_hash_key" ON "password_resets" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_resets_login_id_idx" ON "password_resets" USING btree ("login_id");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_login_id_logins_id_fk" FOREIGN KEY ("login_id") REFERENCES "public"."logins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessions_login_id_idx" ON "sessions" USING btree ("login_id");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_code_encrypted_shape" CHECK ("accounts"."code_encrypted" ~ '^v1[.][A-Za-z0-9_-]{16}[.][A-Za-z0-9_-]{16,}[.][A-Za-z0-9_-]{22}$');
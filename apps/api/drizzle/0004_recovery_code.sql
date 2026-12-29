ALTER TYPE "public"."audit_event_type" ADD VALUE 'recovery_used';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'recovery_code_made';--> statement-breakpoint
ALTER TYPE "public"."audit_event_type" ADD VALUE 'recovery_failed';--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "recovery_lookup" text;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_recovery_lookup_key" ON "accounts" USING btree ("recovery_lookup");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_recovery_lookup_is_hex_sha256" CHECK ("accounts"."recovery_lookup" ~ '^[0-9a-f]{64}$');
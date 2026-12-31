CREATE TABLE "babies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"icon" text NOT NULL,
	"color" text NOT NULL,
	"hidden_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "babies_icon_shape" CHECK ("babies"."icon" ~ '^[a-z]{1,20}$'),
	CONSTRAINT "babies_color_shape" CHECK ("babies"."color" ~ '^[a-z]{1,20}$')
);
--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD COLUMN "baby_id" uuid;--> statement-breakpoint
ALTER TABLE "babies" ADD CONSTRAINT "babies_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "babies_account_id_idx" ON "babies" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "babies_account_id_icon_showing_key" ON "babies" USING btree ("account_id","icon") WHERE "babies"."hidden_at" IS NULL;--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD CONSTRAINT "tummy_logs_baby_id_babies_id_fk" FOREIGN KEY ("baby_id") REFERENCES "public"."babies"("id") ON DELETE set null ON UPDATE no action;
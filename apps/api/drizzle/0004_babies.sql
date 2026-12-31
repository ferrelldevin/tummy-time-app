CREATE TABLE "babies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"icon" text NOT NULL,
	"color" text NOT NULL,
	"hidden_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "babies_icon" CHECK ("babies"."icon" IN ('bear', 'bunny', 'cat', 'dog', 'elephant', 'fish', 'fox', 'frog', 'penguin', 'snail', 'squirrel', 'whale')),
	CONSTRAINT "babies_color" CHECK ("babies"."color" IN ('sage', 'sun', 'teal', 'lilac', 'clay', 'sky'))
);
--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD COLUMN "baby_id" uuid;--> statement-breakpoint
ALTER TABLE "babies" ADD CONSTRAINT "babies_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "babies_account_id_id_key" ON "babies" USING btree ("account_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "babies_account_id_icon_showing_key" ON "babies" USING btree ("account_id","icon") WHERE "babies"."hidden_at" IS NULL;--> statement-breakpoint
ALTER TABLE "tummy_logs" ADD CONSTRAINT "tummy_logs_baby_same_family_fk" FOREIGN KEY ("account_id","baby_id") REFERENCES "public"."babies"("account_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tummy_logs_account_id_baby_id_idx" ON "tummy_logs" USING btree ("account_id","baby_id");
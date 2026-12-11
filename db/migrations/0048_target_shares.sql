ALTER TABLE "ledger_accounts" ADD COLUMN "target_share" integer;--> statement-breakpoint
ALTER TABLE "ledger_accounts" ADD COLUMN "kept_out_of_settling" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "space_members" ADD COLUMN "target_share" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
-- Every contributor starts with an equal share, which isn't anyone's doing to show in the activity.
ALTER TABLE "ledger_accounts" DISABLE TRIGGER "log_updates";--> statement-breakpoint
UPDATE "ledger_accounts" SET "target_share" = 1 WHERE "kind" = 'contributor';--> statement-breakpoint
ALTER TABLE "ledger_accounts" ENABLE TRIGGER "log_updates";--> statement-breakpoint
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "target_share_only_on_contributors" CHECK (("ledger_accounts"."kind" = 'contributor') = ("ledger_accounts"."target_share" is not null));--> statement-breakpoint
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "contributor_target_share_above_zero" CHECK ("ledger_accounts"."target_share" > 0);--> statement-breakpoint
ALTER TABLE "space_members" ADD CONSTRAINT "member_target_share_above_zero" CHECK ("space_members"."target_share" > 0);
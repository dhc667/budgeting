ALTER TYPE "public"."ledger_account_kind" ADD VALUE 'contributor';--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'chipped_in';--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'paid_by';--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'given_back';--> statement-breakpoint
CREATE UNIQUE INDEX "contributor_names_per_space" ON "ledger_accounts" USING btree ("space_id",lower(btrim(regexp_replace("name", '[\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g')))) WHERE "ledger_accounts"."kind" not in ('account', 'expense', 'income', 'opening_balance', 'counterparty');
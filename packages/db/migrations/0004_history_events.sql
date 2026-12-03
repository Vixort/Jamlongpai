ALTER TYPE "public"."hazard_type" ADD VALUE 'storm';--> statement-breakpoint
ALTER TABLE "hazard_events" ADD COLUMN "slug" text;--> statement-breakpoint
UPDATE "hazard_events" SET "slug" = "id"::text;--> statement-breakpoint
ALTER TABLE "hazard_events" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "hazard_events" ADD COLUMN "details" jsonb;--> statement-breakpoint
ALTER TABLE "hazard_events" ADD CONSTRAINT "hazard_events_slug_unique" UNIQUE("slug");
CREATE TABLE "game_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game" text NOT NULL,
	"host_id" uuid,
	"people" integer NOT NULL,
	"bots" integer NOT NULL,
	"seconds" integer NOT NULL,
	"results" jsonb NOT NULL,
	"highlight" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_host_id_users_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_rounds_game_idx" ON "game_rounds" USING btree ("game","created_at");--> statement-breakpoint
CREATE INDEX "game_rounds_host_idx" ON "game_rounds" USING btree ("host_id");--> statement-breakpoint
-- Like every other table: no access through Supabase's public API, only the app's own connection.
ALTER TABLE "game_rounds" ENABLE ROW LEVEL SECURITY;
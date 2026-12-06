CREATE TABLE "user_stamps" (
	"user_id" uuid NOT NULL,
	"stamp_id" text NOT NULL,
	"earned_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_stamps_user_id_stamp_id_pk" PRIMARY KEY("user_id","stamp_id")
);
ALTER TABLE "user_stamps" ADD CONSTRAINT "user_stamps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Like every other table: no access through Supabase's public API, only the app's own connection.
ALTER TABLE "user_stamps" ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."report_category" AS ENUM('flood_repeat', 'drain_blocked', 'road_damage', 'low_wire', 'dark_spot', 'other');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('pending', 'verified', 'forwarded', 'resolved', 'rejected');--> statement-breakpoint
CREATE TABLE "report_confirms" (
	"report_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_confirms_report_id_user_id_pk" PRIMARY KEY("report_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "risk_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category" "report_category" NOT NULL,
	"detail" text NOT NULL,
	"depth_cm" integer,
	"observed_at" timestamp with time zone NOT NULL,
	"geom" geometry(point, 4326) NOT NULL,
	"photo" text,
	"status" "report_status" DEFAULT 'pending' NOT NULL,
	"moderator_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"confirm_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "report_confirms" ADD CONSTRAINT "report_confirms_report_id_risk_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."risk_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_confirms" ADD CONSTRAINT "report_confirms_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_reports" ADD CONSTRAINT "risk_reports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_reports" ADD CONSTRAINT "risk_reports_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "risk_reports_geom_idx" ON "risk_reports" USING gist ("geom");--> statement-breakpoint
CREATE INDEX "risk_reports_status_idx" ON "risk_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "risk_reports_user_idx" ON "risk_reports" USING btree ("user_id","created_at");
-- Request counters shared by every server instance, so a burst spread over many Netlify functions
-- still meets one limit. UNLOGGED: no write-ahead log (cheaper writes); a database crash empties it,
-- which for counters that last at most an hour is fine.
CREATE UNLOGGED TABLE "rate_hits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL
);--> statement-breakpoint
ALTER TABLE "rate_hits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Counts one hit on p_key in a fixed window of p_window seconds, in one statement.
-- Returns the seconds to wait when over p_limit, else 0.
CREATE FUNCTION "rate_hit"(p_key text, p_limit integer, p_window integer) RETURNS integer
LANGUAGE sql VOLATILE AS $$
	INSERT INTO rate_hits AS r (key, window_start, count) VALUES (p_key, now(), 1)
	ON CONFLICT (key) DO UPDATE SET
		window_start = CASE WHEN r.window_start + make_interval(secs => p_window) <= now() THEN now() ELSE r.window_start END,
		count = CASE WHEN r.window_start + make_interval(secs => p_window) <= now() THEN 1 ELSE r.count + 1 END
	RETURNING CASE WHEN r.count > p_limit
		THEN greatest(1, ceil(extract(epoch FROM r.window_start + make_interval(secs => p_window) - now())))::integer
		ELSE 0 END;
$$;--> statement-breakpoint
-- Only the app's own connection may call it: through Supabase's public API anyone could fill the
-- table or lock someone else's account out.
REVOKE ALL ON FUNCTION "rate_hit"(text, integer, integer) FROM PUBLIC;--> statement-breakpoint
DO $$ BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON FUNCTION "rate_hit"(text, integer, integer) FROM anon, authenticated;
	END IF;
END $$;

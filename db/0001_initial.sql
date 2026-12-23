CREATE TABLE IF NOT EXISTS songs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, slug text NOT NULL UNIQUE,
 artist text NOT NULL, album text, description text, audio_key text NOT NULL, cover_key text,
 duration integer NOT NULL CHECK(duration > 0), file_size bigint NOT NULL CHECK(file_size > 0),
 mime_type text NOT NULL, content_hash text NOT NULL UNIQUE, play_count integer NOT NULL DEFAULT 0,
 is_featured boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS songs_status_created ON songs(status,created_at);
CREATE TABLE IF NOT EXISTS categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL UNIQUE, description text,
 cover_key text, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS playlists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL UNIQUE, description text,
 cover_key text, is_featured boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS song_categories (
 song_id uuid REFERENCES songs(id) ON DELETE CASCADE, category_id uuid REFERENCES categories(id) ON DELETE CASCADE,
 PRIMARY KEY(song_id,category_id)
);
CREATE INDEX IF NOT EXISTS category_songs ON song_categories(category_id);
CREATE TABLE IF NOT EXISTS playlist_songs (
 playlist_id uuid REFERENCES playlists(id) ON DELETE CASCADE, song_id uuid REFERENCES songs(id) ON DELETE CASCADE,
 position integer NOT NULL, PRIMARY KEY(playlist_id,song_id)
);
CREATE TABLE IF NOT EXISTS playback_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), song_id uuid NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
 anonymous_session_id text NOT NULL, played_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS plays_song_time ON playback_events(song_id,played_at);
CREATE TABLE IF NOT EXISTS settings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), key text NOT NULL UNIQUE, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);

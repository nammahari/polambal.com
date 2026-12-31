CREATE TABLE posts (
	n INTEGER PRIMARY KEY,
	id TEXT NOT NULL UNIQUE,
	kind TEXT NOT NULL CHECK (kind IN ('rant', 'advice')),
	text TEXT NOT NULL,
	name TEXT NOT NULL,
	created_at TEXT NOT NULL,
	hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX posts_wall ON posts (n) WHERE hidden = 0;
CREATE INDEX posts_kind ON posts (kind, n) WHERE hidden = 0;

-- `who` is a salted hash, only there so one person can't report a post twice.
CREATE TABLE reports (
	post_id TEXT NOT NULL,
	who TEXT NOT NULL,
	PRIMARY KEY (post_id, who)
) WITHOUT ROWID;

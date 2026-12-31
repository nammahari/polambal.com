DROP INDEX posts_kind;
ALTER TABLE posts DROP COLUMN kind;

CREATE TABLE reactions (
	post_id TEXT NOT NULL,
	emoji TEXT NOT NULL,
	who TEXT NOT NULL,
	PRIMARY KEY (post_id, emoji, who)
) WITHOUT ROWID;

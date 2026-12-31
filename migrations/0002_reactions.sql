-- Every post is just a post now, not a rant or advice.
DROP INDEX posts_kind;
ALTER TABLE posts DROP COLUMN kind;

-- `who` is a salted hash that differs on every post, so nobody's reactions can be strung together.
CREATE TABLE reactions (
	post_id TEXT NOT NULL,
	emoji TEXT NOT NULL,
	who TEXT NOT NULL,
	PRIMARY KEY (post_id, emoji, who)
) WITHOUT ROWID;

# polambal.com

A wall for rants and advice. No login, no real name. Polambal is Tamil for grumbling.

One Cloudflare Worker renders every page as plain HTML. Posts live in D1. When something is posted, Browser Run takes a picture of it for link previews and keeps it in R2.

## Run it here

    npm install
    echo SALT=local > .dev.vars
    npm run setup
    npm run dev

Open http://localhost:5191. `npm run setup` adds a few made-up posts, only on your machine. Never run `dev/seed.sql` against the live database.

    npm test

## Put it live

    npx wrangler d1 create polambal
    npx wrangler r2 bucket create polambal-cards
    openssl rand -hex 32 | npx wrangler secret put SALT
    npx wrangler d1 migrations apply DB --remote
    npm run deploy

Put your own `database_id` in `wrangler.jsonc` and your own domains in the `deploy` script of `package.json`.

## Looking after the wall

A post hides itself after five different people report it. A visitor's IP address is never saved. Reports keep a salted hash of it, so one person counts once. Reactions use a random key that the visitor's browser makes up, also hashed, and different on every post. Request logs and traces are off in `wrangler.jsonc` because they can hold visitor details.

Take a post down, using the last part of its address:

    npx wrangler d1 execute DB --remote --command "UPDATE posts SET hidden = 1 WHERE id = 'abcd2345'"

Put one back:

    npx wrangler d1 execute DB --remote --command "DELETE FROM reports WHERE post_id = 'abcd2345'; UPDATE posts SET hidden = 0 WHERE id = 'abcd2345'"

Pages are cached for up to a minute and share images for up to a day, so a change can take that long to show.

## Licence

The code is MIT. The typefaces, [Geist](https://github.com/vercel/geist-font) and [Anek Tamil](https://github.com/EkType/Anek), are under the SIL Open Font License 1.1.

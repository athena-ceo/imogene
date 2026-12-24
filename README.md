<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene

Evolve images. Imogene shows a generation of pictures, each grown from a small mathematical expression; you pick the
ones you like, and they breed the next generation.

The first Imogene was Windows freeware written by Harley Davis and released in 1995, inspired by Karl Sims' *Genetic Images*
exhibit at the Centre Pompidou. This repository is its new version: a multi-user web application for evolving both
images and image filters.

**Status:** evolving, looking closer, keeping images and a garden of one's own; online by invitation.

```bash
./imogene.sh start    # then open http://localhost:3070
```

- [`docs/imogene-initial-overview.docx`](docs/imogene-initial-overview.docx) — the vision
- [`docs/imogene-design-and-plan.md`](docs/imogene-design-and-plan.md) — the design, and the order it is built in
- [`docs/genetic-art-survey.md`](docs/genetic-art-survey.md) — other ways of making art by evolution, and what Imogene takes from them
- [`genome/`](genome/README.md) — the genetic engine, in Python, MIT licence
- `server/` — accounts, evolutions and photos, in Python with Postgres
- `web/` — the screens and the drawing library, in TypeScript; `npm run sheet` there draws a page of images
- [`original/`](original/README.md) — source code of the earlier versions
- [`Papers/`](Papers/README.md) — the paper the technique comes from

## Online

Production runs at <https://apps.athenadecisions.com/imogene/>, by invitation. The first time, on the server, beside the
other applications:

```bash
git clone https://github.com/athena-ceo/imogene.git && cd imogene
(umask 077; echo "DB_PASSWORD=$(openssl rand -hex 24)" > .env)
./imogene.sh deploy prod
./imogene.sh nginx prod                      # adds /imogene/ to the site, and leaves the rest of its file alone
./imogene.sh invite prod "Ana"               # open the link it prints, then My garden, and open an account
./imogene.sh admin prod ana@example.com      # that account now invites the others, on the People screen
```

The short address, <https://imogene.athenadecisions.com/>, leads there too. It needs a DNS record of that name pointing
at the server, and then, once:

```bash
sudo cp nginx/imogene.athenadecisions.com /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/imogene.athenadecisions.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d imogene.athenadecisions.com
```

In the public beta, the first 20 people open an account without an invitation; the People screen shows how many places
are left, adds some, or ends it. In `.env`, `CLAUDE_A_DAY` is the most to spend on Claude in a day, in dollars, and
`CONTACT` the address people write to, contact@athenadecisions.com if it is not set. The server makes a backup each day
by itself, in `backups/`, and erases one after 30 days, once a newer one is whole.

After that, `./imogene.sh deploy prod` brings a new version, with a backup first, and `./imogene.sh rollback prod` goes
back to the one before.


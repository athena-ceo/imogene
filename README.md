<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene

Evolve images. Imogene shows a generation of pictures, each grown from a small mathematical expression; you pick the
ones you like, and they breed the next generation.

The first Imogene was Windows freeware written by Harley Davis and released in 1995, inspired by Karl Sims' *Genetic Images*
exhibit at the Centre Pompidou. This repository is its new version: a multi-user web application for evolving both
images and image filters.

**Status:** evolving, looking closer, keeping images and a garden of one's own; online, for everyone to play with.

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

Production runs at <https://imogene.athenadecisions.com/>. The address is written once, in `web/address`,
and must have a DNS record that points at the server. The first time, on the server, beside the other applications:

```bash
git clone https://github.com/athena-ceo/imogene.git && cd imogene
(umask 077; echo "DB_PASSWORD=$(openssl rand -hex 24)" > .env)
./imogene.sh deploy prod
site=imogene.athenadecisions.com
sudo cp nginx/$site /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/$site /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d $site                # adds https to the installed file
./imogene.sh admin prod ana@example.com      # once Ana has opened a garden there: she now looks after the people
```

Later changes to the marked part of that file go in with `./imogene.sh nginx prod`, which keeps what certbot added, shows
the change, and puts the old file back if nginx refuses the new one.

Imogene lived at `apps.athenadecisions.com/imogene/` until the end of 2026. The part that leads there stays in the nginx
file of that site: Imogene itself sends whoever comes that way on to the same page at its own address.

Anyone can play without an account, which costs nothing: whatever calls Claude and every photo needs one. What a guest
grows is erased 30 days after their last visit. On the People screen, « Activity » shows how many people do what, in
totals that name nobody, and a switch stops new accounts. In `.env`, `CLAUDE_A_DAY` is the most to spend on Claude in a day, in dollars, and
`CONTACT` the address people write to, contact@athenadecisions.com if it is not set. The server makes a backup each day
by itself, in `backups/`, and erases one after 30 days, once a newer one is whole.

After that, `./imogene.sh deploy prod` brings a new version, with a backup first, and `./imogene.sh rollback prod` goes
back to the one before.


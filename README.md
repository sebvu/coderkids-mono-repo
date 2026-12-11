# coderkids monorepo

this repository contains the vibe-coded websites of all of the kids i am teaching for my AI class. it is also an experimentation of agentic workflows, as i am not entirely comfortable or very preachable about agentic AI. anyways, better to learn my enemy rather than being unaware of what its capable of.

## how it is laid out

- `index.html` — the hub. one card per kid, links to `/<slug>/`.
- `<kid-slug>/` — one complete website per kid (its own `index.html`, `style.css`, `script.js`, `media/`).
- `microfrontends.json` — the routing table for the whole group.
- `docs/microfrontends.md` — the app/route map, deploy steps, local dev.

## vercel

the hub is the default app (`coderkids`) and every kid folder is its own project,
routed under `/<slug>`. the hub is live at <https://coderkids-chi.vercel.app>.
the hobby plan caps a microfrontends group at 2 projects, so the group currently holds
only the hub and `coderkids-anna-b`.

deploy one site:

```sh
cd anna-b && vercel deploy --prod
```

**one step is still open:** the group exists but the hobby plan allows 2 projects per
group, so only the hub and `/anna-b/` are wired. every other card 404s on the hub domain
until the limit is raised on the team, then:

```sh
./scripts/finish-group.sh
```

that adds the remaining 13 projects and deploys the full routing table.

## local

```sh
npm run hub            # hub on :4100
cd anna-b && npm run dev
npm run proxy          # proxy on :4000
```
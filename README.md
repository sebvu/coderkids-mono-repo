# coderkids monorepo

this repository contains the vibe-coded websites of all of the kids i am teaching for my AI class. it is also an experimentation of agentic workflows, as i am not entirely comfortable or very preachable about agentic AI. anyways, better to learn my enemy rather than being unaware of what its capable of.

## how it is laid out

- `index.html` — the hub. one card per kid, links to `/<slug>/`.
- `<kid-slug>/` — one complete website per kid (its own `index.html`, `style.css`, `script.js`, `media/`).
- `microfrontends.json` — the routing table for the whole group.
- `docs/microfrontends.md` — the app/route map, deploy steps, local dev.

## vercel

the hub is the default app (`coderkids`) and every kid folder is its own project,
routed under `/<slug>`. the hub is live at <https://coderkids-chi.vercel.app>; the
group still needs one interactive step because the hobby plan caps a group at 2 projects
and this one has 15, so creation asks to raise the limit.

deploy one site:

```sh
cd anna-b && vercel deploy --prod
```

**one-time step still open:** the microfrontends group has to be created interactively,
because creation touches billing and the cli refuses `--non-interactive`. run
`vercel microfrontends create-group` in the repo root (all project options are in
`package.json` `scripts.group`) and confirm. routing starts working once the group exists
and the hub has redeployed.

## local

```sh
npm run hub            # hub on :4100
cd anna-b && npm run dev
npm run proxy          # proxy on :4000
```
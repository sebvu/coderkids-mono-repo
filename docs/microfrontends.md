# Microfrontends layout

This repo is one Vercel microfrontends group. The hub at `/` is the default app;
each kid's site is its own Vercel project routed under `/<slug>` and deployable alone.

## Apps and routes

| Vercel project | Route | Source dir |
| --- | --- | --- |
| `coderkids` (default) | `/` and anything unmatched | repo root `index.html` |
| `coderkids-anna-b` | `/anna-b`, `/anna-b/:path*` | `anna-b/` |
| `coderkids-audrey-j` | `/audrey-j`, `/audrey-j/:path*` | `audrey-j/` |
| `coderkids-braden-p` | `/braden-p`, `/braden-p/:path*` | `braden-p/` |
| `coderkids-bridger-b` | `/bridger-b`, `/bridger-b/:path*` | `bridger-b/` |
| `coderkids-bryce-c` | `/bryce-c`, `/bryce-c/:path*` | `bryce-c/` |
| `coderkids-claire-c` | `/claire-c`, `/claire-c/:path*` | `claire-c/` |
| `coderkids-ella-u` | `/ella-u`, `/ella-u/:path*` | `ella-u/` |
| `coderkids-henrik-f` | `/henrik-f`, `/henrik-f/:path*` | `henrik-f/` |
| `coderkids-jay-b` | `/jay-b`, `/jay-b/:path*` | `jay-b/` |
| `coderkids-kaia-n` | `/kaia-n`, `/kaia-n/:path*` | `kaia-n/` |
| `coderkids-lily-l` | `/lily-l`, `/lily-l/:path*` | `lily-l/` |
| `coderkids-niam-s` | `/niam-s`, `/niam-s/:path*` | `niam-s/` |
| `coderkids-oliver-s` | `/oliver-s`, `/oliver-s/:path*` | `oliver-s/` |
| `coderkids-sarah-f` | `/sarah-f`, `/sarah-f/:path*` | `sarah-f/` |

`microfrontends.json` at the repo root is the routing source of truth and ships with the
default app (`coderkids`). Only the default app needs the file.

## Production

- Hub (default app, works today): `https://coderkids-chi.vercel.app`
- Each app also answers on its own project domain. Most are
  `https://coderkids-<slug>.vercel.app`; where that name was taken Vercel assigned a
  suffix: `coderkids-braden-p-jet`, `coderkids-claire-c-lilac`, `coderkids-bridger-b-virid`.
  Every one of them also serves its prefixed path, e.g.
  `https://coderkids-braden-p-jet.vercel.app/braden-p/`.
- The group gets its own domain when it is created (`vercel microfrontends inspect-group --group coderkids` shows it). Paths like `/anna-b/` only resolve on the group domain; on the hub domain they 404 until then.

## How the prefix is served

A microfrontend receives the original path, so `/anna-b/style.css` reaches Anna's
project. Each kid folder carries a `vercel.json` that strips its own prefix:

```json
{ "rewrites": [
  { "source": "/anna-b",        "destination": "/index.html" },
  { "source": "/anna-b/",       "destination": "/index.html" },
  { "source": "/anna-b/:path*", "destination": "/:path*" }
] }
```

The folder is deployed as the project's own root, so its `index.html`, `style.css` and
`media/` sit at `/`. Because the HTML uses relative references, `/anna-b/` resolves
assets to `/anna-b/...`, the rewrite strips the prefix, and nothing collides. That is why
no `assetPrefix` is configured.

## Group membership limit

The hobby team allows **2 projects per group**. The group currently holds the hub and
`coderkids-anna-b` only, and `microfrontends.json` lists just those two — an app that is
in the config but not in the group makes hub deploys fail.

Once the limit is raised, run `scripts/finish-group.sh`. It swaps in
`microfrontends.full.json` (all 15 apps), adds the other 13 projects and redeploys the
hub. Keep the two files in sync when you add a kid.

## Deploying one site

```sh
cd anna-b && vercel deploy --prod
```

Each app has its own `.vercel/project.json`, so deploys only upload that folder.

## If you connect these projects to Git

The projects currently deploy from the CLI with the app folder as the upload root, so
Root Directory is empty. If you connect the GitHub repo, set each child project's
Root Directory to its folder (`anna-b`, `audrey-j`, …) in Project Settings, otherwise a
git deploy would upload the whole repo.

## Local development

```sh
npm run hub          # default app on :4100
cd anna-b && npm run dev
npm run proxy        # local proxy on :4000
```

Only start the apps you are editing — the proxy falls back to production for the rest.
Ports per app live in `microfrontends.json` (`development.local`).

## Adding a kid

1. Create the folder, build `index.html` there.
2. `vercel project add coderkids-<slug>`, link and deploy it.
3. Add `coderkids-<slug>` to `microfrontends.json` with `routing: [{ "paths": ["/<slug>", "/<slug>/:path*"] }]`.
4. Add `@vercel/microfrontends` to the project list in the group (`vercel microfrontends add-to-group` from the app folder).
5. Add the card to the hub `index.html`.

## Pending: the group

The group itself still has to be created interactively — creating it touches billing and
the CLI refuses `--non-interactive`.

The hobby team allows **2 projects per group**. This group has 15, so creation shows an
upgrade/add-on confirmation for a higher limit. Run
`npx vercel microfrontends create-group` (or `npm run group`) in the repo root and confirm.
<p align="center" width="100%">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://app-dev.vocdoni.io/assets/logo-classic-white.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://app-dev.vocdoni.io/assets/logo-classic.svg" />
      <img alt="Vocdoni logo" src="https://app-dev.vocdoni.io/assets/logo-classic.svg" />
  </picture>
</p>

<p align="center" width="100%">
    <a href="https://github.com/vocdoni/explorer-ng/commits/main/"><img src="https://img.shields.io/github/commit-activity/m/vocdoni/explorer-ng" /></a>
    <a href="https://github.com/vocdoni/explorer-ng/issues"><img src="https://img.shields.io/github/issues/vocdoni/explorer-ng" /></a>
    <a href="https://chat.vocdoni.io"><img src="https://img.shields.io/badge/discord-join%20chat-blue.svg" /></a>
    <a href="https://twitter.com/vocdoni"><img src="https://img.shields.io/twitter/follow/vocdoni.svg?style=social&label=Follow" /></a>
</p>

  <div align="center">
    Vocdoni is the first universally verifiable, censorship-resistant, anonymous, and self-sovereign governance protocol. <br />
    Our main aim is a trustless voting system where anyone can speak their voice and where everything is auditable. <br />
    We are engineering building blocks for a permissionless, private and censorship resistant democracy.
    <br />
    <a href="https://vocdoni.io/developers"><strong>Explore the developer portal »</strong></a>
    <br />
    <h3>More About Us</h3>
    <a href="https://vocdoni.io">Vocdoni Website</a>
    |
    <a href="https://vocdoni.app">Web Application</a>
    |
    <a href="https://explorer.vote/">Blockchain Explorer</a>
    |
    <a href="https://law.mit.edu/pub/remotevotingintheageofcryptography/release/1">MIT Law Publication</a>
    |
    <a href="https://vocdoni.io/contact">Contact Us</a>
    <br />
    <h3>Key Repositories</h3>
    <a href="https://github.com/vocdoni/vocdoni-app">Vocdoni App</a>
    |
    <a href="https://github.com/vocdoni/vocdoni-node">Vocdoni Node</a>
    |
    <a href="https://github.com/vocdoni/vocdoni-integrator-sdk">Vocdoni Integrator SDK</a>
    |
    <a href="https://github.com/vocdoni/explorer-ng">Vocdoni Explorer</a>
  </div>

# Vocdoni Explorer

A block explorer and vote-verification site for the Vocdoni protocol. Look up an organization, browse
its elections, check the live results, or take a vote receipt and confirm it was actually counted —
all backed directly by a Vocdoni gateway, with no server of its own in between.

## What you can do with it

**Browse organizations and elections**
See an organization's on-chain profile — name, description, avatar — and every election it has run.
Each election page shows its configuration, census, timing, and results, rendered per question with
the correct interpretation for that ballot type (single-choice, approval, ranked, budget, quadratic).

**Verify a vote**
Paste in a vote nullifier and get a receipt: was it registered, in which block, and was it later
replaced by a newer vote from the same voter? Ballot contents are shown as the actual choices made,
not raw numbers. For encrypted elections whose keys have since been published, the ballot is decrypted
right in your browser — nothing is sent anywhere to reveal it.

**Print a proof of your vote**
Any verified vote can be downloaded as a PDF receipt, with a QR code that links straight back to its
verification page.

**Explore the chain**
Blocks, transactions, accounts, balances and transfers, and the validator set. One search box accepts
a block height, a transaction hash, an election or organization ID, or a vote nullifier, and takes you
to the right page.

**Watch the network**
A dashboard with chain height, block time, and vote/transaction throughput over time, plus a
monitoring view for validator status.

## Quickstart

Requires Node.js 22.19+ and [pnpm](https://pnpm.io) (`corepack enable` picks up the version pinned in
`package.json`).

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>. With no configuration it talks to the public gateway at
`https://api.vocdoni.io/v2` — see [Configuration](#configuration) to point it at a different one.

## Configuration

| Variable            | Default                     | Description                                                                 |
| ------------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `VOCONE_API_URL`    | `https://api.vocdoni.io/v2`  | Base URL of the gateway's v2 API. A bare host is normalised, so `https://api.vocdoni.io` becomes `…/v2`. |
| `VOCONE_REFRESH_MS` | `15000`                      | Poll interval for live data, in milliseconds. Values below `15000` are ignored. |
| `RELEASE_VERSION`   | `dev`                        | Version `/version.json` reports, `vX.Y.Z`. Set by the deploy.                 |
| `EXPLORER_PORT`     | `8080`                       | Host port published by Docker Compose.                                       |

Copy `.env.example` to `.env` to set these locally. Both names also work with a `VITE_` prefix. You
can also switch the API endpoint at any time from the field in the app's header — that choice is
remembered in your browser and overrides everything else.

## Running it yourself

### Docker Compose

```bash
cp .env.example .env      # optional — sensible defaults are baked in
docker compose up -d --build
```

The explorer is then served at <http://localhost:8080>. Changing `.env` and restarting the container
is enough to point it at a different gateway — no rebuild required.

### Docker

```bash
docker build -t vocdoni/explorer-ng .
docker run -d -p 8080:80 \
  -e VOCONE_API_URL=https://api.vocdoni.io/v2 \
  -e VOCONE_REFRESH_MS=15000 \
  vocdoni/explorer-ng
```

The image answers `X-Robots-Tag: noindex`, so search engines skip it. To have your site indexed, remove
those lines from `docker/nginx/default.conf` and build your own image.

### Static hosting

```bash
pnpm install --frozen-lockfile
pnpm build             # writes dist/
```

`dist/` is a plain static bundle you can serve from nginx, Caddy, S3/CloudFront, or similar. Two
things to get right:

- Serve it at the root of its domain (not a subpath) and make sure every unknown path falls back to
  `index.html` — the app uses client-side routing.
- To point a pre-built bundle at a different gateway without rebuilding, replace
  `dist/runtime-config.js` with your own values after the build.

## Deployment

Vocdoni's own sites are Cloudflare Workers that only serve the static build (`wrangler.jsonc`, no
Worker script). `.github/workflows/deploy.yml` builds and deploys them:

| Event                   | Wrangler `--env` | Worker                 | Domain                              |
| ----------------------- | ---------------- | ---------------------- | ----------------------------------- |
| Push to `main`          | `dev`            | `vocdoni-explorer-dev` | `dev.explorer.vote`                 |
| Dispatch with `env=stg` | `stg`            | `vocdoni-explorer-stg` | `stg.explorer.vote`                 |
| Dispatch with `env=lts` | `lts`            | `vocdoni-explorer`     | `explorer.vote`                     |
| Pull request            | `dev`            | `vocdoni-explorer-dev` | a [preview](#pull-request-previews) |

Every run lints, tests and builds the commit, then serves the build with `wrangler dev` and checks it. A
push or a dispatch then deploys it and runs the same checks against the domain. Any failed step fails
the run.

Staging and production are dispatched by vocdoni-infra, with the commit its manifest pins. The workflow
refuses a dispatch or a re-run by anyone else. A dispatch builds that commit but deploys it with the
wrangler, the `wrangler.jsonc` and the scripts of `main`, and writes the gateway of its environment
into `runtime-config.js`. An optional `version` input (`vX.Y.Z`) is what `/version.json` reports next to the
commit and the run; without it, `dev`.

Each site answers on its own domain only, and only production is indexable. It serves a `robots.txt` that
allows crawling. The others answer `X-Robots-Tag: noindex` and have no `robots.txt`, because one that
blocked crawlers would keep them from seeing the noindex.

> [!WARNING]
> Never run `wrangler deploy --env <env>` by hand. It puts your local `dist/` on that environment's
> live domain. Add `--dry-run` to check the configuration without uploading anything.

### Pull request previews

`.github/workflows/cloudflare-preview.yml` publishes the build of each pull request at
`https://pr-<n>-vocdoni-explorer-dev.<subdomain>.workers.dev`, which stays the same for the life of
the pull request. It comments that address on the pull request and reports a `Cloudflare preview`
check, which links to the preview when it succeeds and to the run when it fails.

A pull request can edit the workflow it runs, so its own run holds no Cloudflare token. The preview
workflow starts when that run ends and always runs `main`'s copy. It only uploads the files the pull
request's run built.

- Pull requests from forks and from Dependabot get no preview.
- A preview is a version of the `dev` Worker, and Cloudflare only keeps the 100 newest versions.

### Try it locally

```bash
pnpm build
pnpm cf:prepare                       # add --noindex for any site but production
pnpm cf:dev                           # serves dist/ on :8787; leave it running
pnpm cf:smoke http://127.0.0.1:8787   # in another terminal; add --noindex if you prepared with it
```

`pnpm cf:prepare --noindex` appends the noindex rule to `dist/_headers` and refuses to do it twice, so
run `pnpm build` again before preparing again. Without `--noindex` it writes `dist/robots.txt`.

`pnpm cf:smoke <url> [--noindex]` checks any running site: the `index.html` fallback, the cache rules and
every header of the `/*` block of `public/_headers`. Without `--noindex` it expects a `robots.txt` and no
`X-Robots-Tag`. With `BUILD_DIR=dist` it reads the headers from that build instead and checks that the
site serves the build's entry script.

### Set it up

The token can deploy every Worker in the account, so it must only exist where a pull request cannot
read it. Do these in order:

1. In Settings > Environments, restrict the deployment branches of `dev`, `stage` and `production` to
   `main`.
2. Create a Cloudflare API token for this purpose from the "Edit Cloudflare Workers" template,
   limited to the one account and the `explorer.vote` zone.
3. Add it as the secret `CLOUDFLARE_API_TOKEN` to those three environments and nowhere else.
4. Add the repository variables `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_WORKERS_SUBDOMAIN` (the
   account's `workers.dev` subdomain, without `.workers.dev`).
5. If a domain still has a CNAME record, its first deploy uploads the Worker and then fails with code
   100117, because Cloudflare refuses a custom domain on a host that has one. Repoint any other record
   that targets that host, delete the CNAME and re-run the failed job, which attaches the domain. For
   staging and production, run vocdoni-infra's apply again instead. If a dev run is over 3 days old its
   build has expired, so start a new run first. The site is down in between, and resolvers may remember the missing name for up to 30 minutes more.

`VOCONE_API_URL` and `VOCONE_REFRESH_MS` are optional variables: on `stage` and `production` for
those sites, and on the repository for dev and pull requests.

A Worker's custom domain covers only the exact host it names, so `www.explorer.vote` needs its own
setup: a proxied DNS record for `www`, and a Redirect Rule (Rules > Redirect Rules) that answers with a
301 to `https://explorer.vote`, keeping the path and the query string.

### Roll back

For staging and production, pin the earlier commit in vocdoni-infra's manifest and apply it. That works
for any commit that ships `public/_headers`, and it lasts. For dev, revert the change on `main`.

A Worker can go back to an earlier version faster, without a build: in the Cloudflare dashboard
(Workers & Pages > the Worker > Deployments > Rollback), or with wrangler, with `CLOUDFLARE_API_TOKEN`
and `CLOUDFLARE_ACCOUNT_ID` set:

```bash
pnpm exec wrangler versions list --env lts        # each version's message is the commit it was built from
pnpm exec wrangler rollback <version-id> --env lts --message "why"
```

`--env` is `dev`, `stg` or `lts`. Only the 100 newest versions can be rolled back to. vocdoni-infra's
drift check does not see such a rollback, and the next deploy of that environment overrides it.

## What it connects to

Any server exposing a Vocdoni gateway's **v2 REST API** — the public `https://api.vocdoni.io/v2`
gateway, a self-hosted one, or a local `voconed` instance. Everything the explorer does is read-only:
it never submits transactions and holds no keys, so pointing it at a gateway is always safe.

## Contributing

See [AGENTS.md](AGENTS.md) for the development setup, coding conventions, and testing guidelines.

## License

GNU Affero General Public License v3.0 or later. See [LICENSE](LICENSE).

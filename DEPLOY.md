# Deploy on Vercel (4 projects from one GitHub repo)

The signed, public sites are committed in `deploy/`: `desk` (procurement desk + Playground), `a`, `b` (honest vendors), `c` (rogue vendor, its signature is replayed from A).
Each folder is its own Vercel project. No private key is in the repo.

## One time
1. Push this repo to GitHub.
2. In Vercel: **Add New > Project**, import the repo, four times. For each:

| Project name (exact) | Root Directory |
|---|---|
| `qubro-tm-desk` | `deploy/desk` |
| `qubro-tm-a` | `deploy/a` |
| `qubro-tm-b` | `deploy/b` |
| `qubro-tm-c` | `deploy/c` |

   Framework Preset: **Other**. Build Command: empty. Output Directory: empty. Deploy.
3. The signatures are bound to the origins `https://<project-name>.vercel.app`. If Vercel gave a different URL (name taken), tell the maintainer the real four URLs, and `deploy/` is rebuilt and re-signed.
4. If a site asks for a Vercel login when opened in a private window, turn off Deployment Protection for production (Project > Settings > Deployment Protection).

## Check
```bash
npx tsx tools/check-live.mjs        # CORS headers, A and B trusted, C blocked
```
Then open `https://qubro-tm-desk.vercel.app`, run the demo, and open `/playground.html`.

## Rebuild / re-sign
`npm run deploy:build -- --key keys/<kid>.private.jwk.json --kid <kid> [--desk URL --a URL --b URL --c URL] [--days 120]`
Signatures last 120 days by default. Commit `deploy/` and push; Vercel redeploys.
Never commit `keys/`.

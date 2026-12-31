# Migrate pointing-poker from the personal AWS account → the Utmost Solutions LLC account

**Goal:** redeploy this SST app into the LLC AWS account, repoint its DNS, verify, and delete the old version in the personal account. This mirrors a migration just completed for the sibling `athlorium` app — the playbook and gotchas below are battle-tested.

## Accounts & credentials
- **Old / personal account:** `505312524874` — AWS CLI profile `default` (IAM user `john`).
- **New / LLC account:** `749741404866` — AWS CLI profile `utmost-solutions` (IAM user `jwhaley5`), region `us-east-1`.
- The `athlorium.com` Route 53 **hosted zone already lives in the LLC account** (zone id `Z041897515XN8U5H46JM1`). All of pointing-poker's domains are subdomains of it (`pointing.athlorium.com`, `api.pointing.athlorium.com`, `ws.pointing.athlorium.com`), so once you deploy in LLC, `sst.aws.dns()` can manage those records automatically (it finds the zone in the same account).

### ⚠️ Credential gotchas (these bit us repeatedly on athlorium)
1. **SST/Pulumi can't read the `utmost-solutions` profile directly** — it uses a custom `login_session` helper the Go SDK doesn't understand. Before any `sst` command, materialize real creds into the env:
   ```bash
   eval "$(aws configure export-credentials --profile utmost-solutions --format env)"
   ```
2. **Those creds are only ~15 minutes long.** A full `sst deploy` (refresh + build + CloudFront/API waiters) routinely outlives them and dies mid-deploy with `ExpiredToken`. Options:
   - **Best:** run the deploy via the GitHub Action / an OIDC deploy role (1-hour creds), or
   - mint a **temporary long-lived** IAM access key for `jwhaley5`, deploy, then **delete the key** immediately:
     ```bash
     eval "$(aws configure export-credentials --profile utmost-solutions --format env)"
     CREDS=$(aws iam create-access-key --user-name jwhaley5 --output json)
     unset AWS_SESSION_TOKEN
     export AWS_ACCESS_KEY_ID=$(echo "$CREDS"|jq -r .AccessKey.AccessKeyId)
     export AWS_SECRET_ACCESS_KEY=$(echo "$CREDS"|jq -r .AccessKey.SecretAccessKey)
     # ... npx sst deploy --stage production ...
     aws iam delete-access-key --user-name jwhaley5 --access-key-id "$AWS_ACCESS_KEY_ID"
     ```
     (`jwhaley5` allows only 2 keys; verify with `aws iam list-access-keys --user-name jwhaley5` and delete leftovers — on athlorium the in-script delete silently failed once.)

## What pointing-poker is (from `sst.config.ts`)
- App name `pointing-poker`, `home: "aws"`, region `us-east-1`, `removal: retain` + `protect: true` on production.
- `sst.aws.Dynamo` table; `sst.aws.ApiGatewayWebSocket` (`ws.pointing.athlorium.com`) with routes connect/disconnect/default/join/vote/reveal/startRound/setRoomTitle/setRoundTitle/sync; `sst.aws.ApiGatewayV2` HTTP API (`api.pointing.athlorium.com`, `POST /rooms`); `sst.aws.StaticSite` frontend (`pointing.athlorium.com`, Vite build, env `VITE_WS_URL`/`VITE_API_URL`).
- Uses **`sst.aws.dns()`** for all three domains (SST manages Route 53 records + auto-creates/validates ACM certs). This is simpler than athlorium (which hardcoded a cert ARN + `dns:false`).

## Old-account (505312524874) resources to delete after cutover
Confirmed present on 2026-06-24 (profile `default`):
- **CloudFront:** `E1X42WNGLTGVC3` (alias `pointing.athlorium.com`).
- **S3:** `pointing--production-pointingpokerfrontendassetsbucket-sbuawvtu`.
- **API Gateway v2:** prod HTTP `bpkqe2m903`, prod WS `lwa39nbvnc`, dev HTTP `ps8wfr14ec`, dev WS `7s0usgeu08` — plus their **custom domain names** `api.pointing.athlorium.com` / `ws.pointing.athlorium.com` (API Gateway custom domains are *account-scoped*, so they can coexist in both accounts during migration — no global conflict like CloudFront CNAMEs).
- **Lambda:** many `pointing-poker-{dev,production}-…wsapiRoute…Handler…` + http handlers.
- **DynamoDB:** `pointing-poker-dev-…table-…`, `pointing-poker-production-…table-…`.
- **IAM roles / CloudWatch log groups** for the above.
- Shared infra to **leave alone:** `sst-state-ovsvftanzbhk` / `sst-asset-ovsvftanzbhk` (the old account's SST state bucket is shared across apps).

## Recommended migration order

Because game data is transient (DynamoDB rows carry a TTL), the simplest path is **tear down old → deploy new** (a short pointing-poker outage is fine). This also frees the `pointing.athlorium.com` CloudFront CNAME *before* the new deploy, avoiding the cross-account `CNAMEAlreadyExists` error.

### Step 1 — Tear down the old (personal-account) deployment
Two options:

**A. Clean SST removal (preferred if state is intact).** In this repo, temporarily set `removal: "remove"` and `protect: false` for production in `sst.config.ts`, then with **old-account creds** (`AWS_PROFILE=default` / unset the LLC env):
```bash
npx sst remove --stage production
```
SST reads its state from the old account's `sst-state` bucket and deletes everything it created (distro, APIs, lambdas, table, roles, buckets). Revert the config edits afterward.

**B. Manual CLI teardown (if `sst remove` balks on protect/retain or state drift).** Same pattern used for athlorium:
1. Disable the CloudFront distro (`get-distribution-config` → set `Enabled=false` → `update-distribution --if-match <ETag>`), wait until `Status=Deployed` (~15 min), then `delete-distribution --if-match`.
2. Delete the API Gateways (`apigatewayv2 delete-api --api-id …` for all 4) and their custom-domain-names (`delete-domain-name`).
3. Empty + delete the frontend S3 bucket (purge object **versions** + delete-markers first if versioned, then `delete-bucket`).
4. Delete the Lambdas, DynamoDB tables, IAM roles (delete inline policies + detach managed first), CloudWatch log groups.

### Step 2 — Deploy into the LLC account
With LLC creds (and a non-expiring key per the gotchas above):
```bash
eval "$(aws configure export-credentials --profile utmost-solutions --format env)"
# (switch to a long-lived key as shown above for the actual deploy)
npx sst deploy --stage production
```
- `sst.aws.dns()` will create the Route 53 A/alias records + ACM certs in the LLC `athlorium.com` zone automatically and **UPSERT over the old records** that currently point at the personal account.
- If you did NOT tear down old first, the StaticSite deploy will fail with `CNAMEAlreadyExists` on `pointing.athlorium.com` — go free that alias from old distro `E1X42WNGLTGVC3` (empty `Aliases`, set `ViewerCertificate` to `{CloudFrontDefaultCertificate:true,MinimumProtocolVersion:"TLSv1",CertificateSource:"cloudfront"}`, update, wait for `Deployed`), then redeploy. (API Gateway custom domains don't have this problem.)
- Frontend env (`VITE_WS_URL`/`VITE_API_URL`) is baked at build from SST outputs, so a fresh deploy points the site at the new API/WS URLs automatically. If deploying locally, `rm -rf frontend/dist` (and any Vite cache) to avoid a stale build.

### Step 3 — Verify
```bash
curl -sI https://pointing.athlorium.com | head        # 200, LLC distro
curl -s https://api.pointing.athlorium.com/...         # API reachable
# open the app, create a room, confirm websocket (ws.pointing.athlorium.com) connects
```

## Notes
- No SES / email in this app, so no email identity work (unlike athlorium).
- If you keep deploys in CI, set the deploy role/secret to the LLC account and confirm any `NEXT_PUBLIC_*`/`VITE_*` repo vars point at the new URLs.
- After verifying, optionally delete the old `pointing.athlorium.com` ACM cert in the personal account (harmless if left).

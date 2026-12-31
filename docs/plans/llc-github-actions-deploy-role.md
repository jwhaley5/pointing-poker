# Plan: Point GitHub Actions deploys at the Utmost Solutions LLC account

**Status:** Implemented and verified (2026-12-30)
**Last updated:** 2026-12-30

## Implemented configuration

- IAM role: `arn:aws:iam::749741404866:role/pointing-poker-github-actions`
  - Trust: GitHub OIDC provider in `749741404866`, `aud = sts.amazonaws.com`,
    `sub` matching `repo:jwhaley5/pointing-poker:*` (no environment restriction, per owner
    decision).
  - Session duration: 3600 seconds.
- Attached scoped managed policies:
  - `arn:aws:iam::749741404866:policy/pointing-poker-github-actions-core`
    (SST state/asset/app S3 buckets, SSM bootstrap/secrets, ECR bootstrap, pointing-poker
    DynamoDB, pointing-poker Lambda functions, pointing-poker log groups, pointing-poker IAM
    roles, STS read calls).
  - `arn:aws:iam::749741404866:policy/pointing-poker-github-actions-edge`
    (API Gateway, CloudFront, ACM certificates, Route 53 alias/validation records in
    `Z041897515XN8U5H46JM1`).
- GitHub `prod` environment variable `AWS_ROLE_ARN` updated to the new role.
- Verified via workflow run `52878273091` (`CICD`, `workflow_dispatch`, `environment=prod`):
  all steps passed, including `npx sst deploy --stage production`; SST state updated at
  `2026-12-31 01:25:11 UTC`.
- Old personal-account `github-deploy-role` still trusts `jwhaley5/pointing-poker` and
  `jwhaley5/athlorium.com`; left untouched because `athlorium.com` still uses it.

## Goal

Make the `CICD` workflow in `.github/workflows/` deploy `pointing-poker` production into the
Utmost Solutions LLC AWS account (`749741404866`) via GitHub OIDC, with a tightly scoped trust
relationship and without widening the shared LLC deployment role.

## Current state (verified 2026-12-30)

- The app is already deployed and live in the LLC account (`749741404866`):
  - CloudFront distribution `EC8ZVIHIJ72UL` (`pointing.athlorium.com`)
  - API Gateway HTTP + WebSocket APIs with custom domains
  - Lambda functions, DynamoDB table, S3 site bucket, Route 53 records, ACM certs
  - SST state: `app/pointing-poker/production.json` in LLC bucket `sst-state-ohzooeozavez`
- The old personal account (`505312524874`) has no pointing-poker resources left.
- `.github/workflows/cicd.yml` assumes `vars.AWS_ROLE_ARN` using `id-token: write` and the
  `prod`/`qa` GitHub environment.
- The `AWS_ROLE_ARN` variable is set at the GitHub **`prod` environment** level, not repo
  level, and currently points to the **old personal account**:
  `arn:aws:iam::505312524874:role/github-deploy-role`
- The old personal-account role still exists with `AdministratorAccess` and trusts
  `repo:jwhaley5/pointing-poker:*` (and `repo:jwhaley5/athlorium.com:*`).
- The LLC account has a shared `utmost-solutions-github-actions` role with
  `AdministratorAccess`, but its trust policy only allows `repo:Utmost-Solutions-LLC/*`.
  `pointing-poker` lives under `jwhaley5`, so it cannot assume that role as-is.
- The GitHub `prod` environment has **no protection rules** and no deployment branch policy.
- The repo is public.

**Risk today:** dispatching the workflow would target the old personal AWS account, and the
personal account still has an OIDC-assumable admin role trusting this repo.

## Recommended approach

Create a **dedicated** LLC deploy role for this repo. Do **not** add `jwhaley5/pointing-poker`
to the shared `utmost-solutions-github-actions` role's trust policy.

### 1. Create dedicated LLC role

Name: `pointing-poker-github-actions`
Account: `749741404866` (profile `utmost-solutions`)

Trust policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "GitHubOIDC",
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::749741404866:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:jwhaley5/pointing-poker:environment:prod"
        }
      }
    }
  ]
}
```

Notes:
- The `environment:prod` subject claim matches only jobs running under the `prod` GitHub
  environment (the workflow sets `environment: ${{ inputs.environment }}`).
- `MaxSessionDuration` of 3600s (1 hour) is enough for the 30-minute workflow timeout.
- Permissions: SST/Pulumi needs broad permissions (IAM role/policy creation, Lambda,
  CloudFront, Route 53, ACM, S3, DynamoDB, API Gateway, CloudWatch Logs). Two options:
  - **Pragmatic:** attach `AdministratorAccess` initially, with the tightly scoped trust
    policy and GitHub environment protections below.
  - **Hardened:** start with `AdministratorAccess` to establish deploys, capture actual API
    usage (CloudTrail/access analyzer), then replace with a scoped inline/managed policy and
    re-test. Do not leave `AdministratorAccess` forever without at least the trust and
    environment restrictions.

### 2. Update GitHub environment configuration

- Set the `prod` environment variable `AWS_ROLE_ARN` to:
  `arn:aws:iam::749741404866:role/pointing-poker-github-actions`
  Example:
  ```bash
  gh variable set AWS_ROLE_ARN --env prod --repo jwhaley5/pointing-poker \
    --body "arn:aws:iam::749741404866:role/pointing-poker-github-actions"
  ```
- Protect the `prod` environment:
  - Restrict deployment branches/tags to `main` only.
  - Optionally add required reviewers for `prod`.
- Confirm no repo-level `AWS_ROLE_ARN` overrides the environment value (currently none).
- If a `qa` environment is added later, create a separate non-prod role/trust or use a stage
  subject that does not grant production access.

### 3. Verify

1. Run the `CICD` workflow via `workflow_dispatch` with `environment: prod`.
2. Confirm the workflow assumes
   `arn:aws:iam::749741404866:role/pointing-poker-github-actions` and `sst deploy --stage
   production` succeeds against the LLC account.
3. Confirm CloudFront/API Gateway/Lambda/SST state remain in the LLC account and nothing is
   created in the personal account.
4. Smoke-test:
   - `curl -sI https://pointing.athlorium.com` -> 200 from LLC CloudFront
   - `POST https://api.pointing.athlorium.com/rooms` creates a room
   - WebSocket to `wss://ws.pointing.athlorium.com` connects (create/join a room in the UI)

### 4. Clean up legacy personal-account access

- Remove `repo:jwhaley5/pointing-poker:*` from the trust policy of the personal-account
  `github-deploy-role` (or delete the role once `athlorium.com`, which shares it, is also
  migrated off).
- Do not delete the personal-account OIDC provider until no repo or role depends on it.
- The shared personal-account SST buckets (`sst-state-ovsvftanzbhk`,
  `sst-asset-ovsvftanzbhk`) are intentionally retained; old SST state for pointing-poker
  remains there but no live resources do.

## Rollback

- Restore the previous `prod` environment variable value:
  `arn:aws:iam::505312524874:role/github-deploy-role` (only if a rollback to the old account is
  actually desired — note the old account no longer hosts the app).
- Delete the new IAM role after removing its policies.
- No application code or SST config changes are required for this plan.

## Decisions and follow-ups

- [x] Scoped deploy policy applied immediately (no `AdministratorAccess`).
- [x] No GitHub environment/branch/reviewer restrictions added (per owner decision).
- [ ] Remove `jwhaley5/pointing-poker` from the old personal-account `github-deploy-role`
  trust policy (or delete the role once `athlorium.com` is migrated off it).
- [ ] Whether to also migrate `qa` (workflow supports it, but no `qa` environment exists in
  this repo yet).

## Local-only note

`MIGRATION_TO_LLC.md` (the original migration runbook) is intentionally kept on this local
branch and is **not pushed** to GitHub.

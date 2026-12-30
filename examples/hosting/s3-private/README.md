# Private S3 bucket

For teams without Cloudflare: a private bucket that expires old reports, and a
role that lets one GitHub repository upload to it without a stored AWS key.

## What it creates

- the S3 bucket: public access blocked, encrypted at rest (SSE-S3), HTTPS only
- lifecycle rules that delete `runs/` and `index/` after the same number of days
- an IAM role that pull request runs of one repository can assume through GitHub
  OIDC; it can write under `runs/` and `index/`, and nothing else
- the account's GitHub OIDC provider, unless you pass an existing one

## Apply

```sh
cp terraform.tfvars.example terraform.tfvars   # then fill it in
terraform init
terraform apply
```

- **`github_oidc_provider_arn`.** AWS allows one GitHub provider per account. If
  yours has it, pass its ARN.
- **`github_repository`** must match what GitHub puts into the token, letter for
  letter. A repository created, renamed or transferred after 15 July 2026, or
  one that opted in, uses
  [immutable subjects](https://docs.github.com/en/actions/reference/security/oidc#immutable-subject-claims)
  with the numeric IDs in them. This prints that form:

  ```sh
  gh api repos/example-org/infrastructure \
    --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"'
  ```

  With the wrong form, the workflow fails with `Not authorized to perform
  sts:AssumeRoleWithWebIdentity`. A job that names an `environment:` has another
  subject again, and needs a change in `upload-role.tf`.

- **Forks.** If the repository is private, keep both **Send write tokens to
  workflows from pull requests** and **Send secrets to workflows from pull
  requests** off in its Actions settings: with the first on, a fork's pull request
  may be able to assume the upload role, whose trust policy cannot tell a fork
  from a branch ([why](../../../docs/security.md#keep-two-settings-off)).
- **GitHub Enterprise Server.** The template is for GitHub.com. On a server of your
  own it fails closed: the role trusts only GitHub.com's tokens, so no job there
  can assume it. To use it, put your server's
  [issuer](https://docs.github.com/en/enterprise-server@latest/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws),
  `https://HOSTNAME/_services/token`, in place of
  `https://token.actions.githubusercontent.com` in `upload-role.tf`, and the same
  without `https://` in the names of the two conditions.

Then set the variables. None of them is secret:

```sh
REPO=example-org/infrastructure
gh variable set PLANS_BUCKET      -R "$REPO" --body "$(terraform output -raw bucket)"
gh variable set PLANS_REGION      -R "$REPO" --body "$(terraform output -raw region)"
gh variable set PLANS_UPLOAD_ROLE -R "$REPO" --body "$(terraform output -raw upload_role_arn)"
```

and copy [s3-single-workspace.yml](../../workflows/s3-single-workspace.yml).

## Which link to put in the comment

**The console link (default).** It opens the object's page in the AWS console,
where *Open* shows the report. It lives as long as the report, gives nothing to
someone who only has the link, and works for a matrix. Reviewers need to sign in
to the account with `s3:GetObject` on `runs/*` of this bucket; the template does
not grant that to anyone.

**A presigned link.** It needs no sign-in, and that is also its problem:

- **Whoever holds it can read the report.** Everyone who can read the comment
  can, and so can everyone they forward it to. Never use it in a public
  repository.
- **It is short-lived.** A link dies with the credentials that signed it. A role
  session lasts 12 hours at most, whatever `--expires-in` says. A pull request
  that waits overnight has a dead link, and only a new run makes another.
  Seven days is possible only with the long-lived key of an IAM user, which this
  template avoids on purpose.
- **It is fragile.** The link carries the session token. The aggregate action
  drops links over 2,048 characters, which a long token can reach, and GitHub
  may mask the access key ID in the job summary and so break the link there.
- **The upload role must be able to read reports,** so anyone who can run a
  workflow in the repository can too.

If same-day review is enough for you, set `presigned_link_hours` (1 to 12),
apply, and uncomment the presigned lines in the workflow. To send one report to
one person, sign a link yourself instead:

```sh
aws s3 presign s3://<bucket>/runs/<...>/index.html --expires-in 3600
```

If reviewers have no AWS access and pull requests wait for days, S3 alone does
not fit. Use [R2 with Access](../r2-access), or put CloudFront with signed
cookies in front of this bucket.

Neither link is a place for
[`show-sensitive`](../../../docs/security.md#showing-sensitive-values-show-sensitive):
the workflow leaves it out.

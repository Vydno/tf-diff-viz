# R2 behind Cloudflare Access

A private R2 bucket served on your own hostname, with Cloudflare Access asking
for your sign-in before any page. For pages that list past runs as well, use
[r2-access-history](../r2-access-history) instead.

## What it creates

- the R2 bucket, with its public `r2.dev` address set to off
- lifecycle rules that delete `runs/` and `index/` after the same number of days
- an Access policy with your allow list, and an Access application on the whole
  hostname
- the bucket's custom domain, only after the application exists
- an API token that can read and write objects in this one bucket

One `terraform apply` does it all, in that order. Connecting a domain is what
makes a bucket public, so the domain depends on the Access application. A change
of hostname, or anything else that replaces the application, takes the domain
down first and puts it back last.

> [!WARNING]
> That order holds only for what Terraform does. **Deleting the Access application
> in the Cloudflare dashboard opens the bucket to everyone** until the next
> `terraform apply` puts the application back. To take the reports offline, remove
> the bucket's custom domain instead.

## Before you start

- A Cloudflare account with R2 switched on and a Zero Trust team set up.
- The hostname's zone in the same account.
- A sign-in method in Zero Trust: your identity provider, or one-time codes by
  email.
- An API token for Terraform in `CLOUDFLARE_API_TOKEN`, with these account
  permissions: **Workers R2 Storage: Edit**, **Access: Apps and Policies:
  Edit** and **Account API Tokens: Edit**. The last one lets it create the
  upload token.
- The right to hand that last permission out. To create account API tokens,
  Cloudflare
  [asks for](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/)
  Super Administrator status or API Token Provisioning capabilities, and a member
  can only grant a token permissions that they have themselves.

## Apply

```sh
cp terraform.tfvars.example terraform.tfvars   # then fill it in
terraform init
terraform apply
```

At least one of `allowed_emails`, `allowed_email_domains` and
`allowed_access_group_ids` must be set, or Terraform stops: there is no
"everyone" default. For a group of your identity provider, make an Access group
with a rule for it and pass the Access group's ID, a UUID.

`allowed_email_domains` lets in everyone with an address at the domain, so give
only domains of your own. Terraform refuses the best-known public mail providers,
such as `gmail.com`, but it does not know them all.

> [!IMPORTANT]
> The state holds the upload token, and that token can read every report. Keep
> the state in an encrypted remote backend that only people who may read the
> reports can open.

## Check that it is closed

Do this before the first report goes up, and always before turning on
`show-sensitive`:

```sh
curl -sI https://plans.example.com/ | grep -i -e '^HTTP' -e '^location'
```

It must answer with a redirect to `<your-team>.cloudflareaccess.com`. The domain
takes a few minutes to become active after the first apply. Then open it in a
browser as someone who is not on the list, and see them refused.

## Give the workflow its settings

These commands pass the two secrets on without showing them:

```sh
REPO=example-org/infrastructure
terraform output -raw r2_access_key_id     | gh secret set R2_ACCESS_KEY_ID -R "$REPO"
terraform output -raw r2_secret_access_key | gh secret set R2_SECRET_ACCESS_KEY -R "$REPO"
gh variable set R2_BUCKET     -R "$REPO" --body "$(terraform output -raw bucket)"
gh variable set R2_ACCOUNT_ID -R "$REPO" --body "$(terraform output -raw account_id)"
gh variable set PLANS_URL     -R "$REPO" --body "$(terraform output -raw base_url)"
```

R2 takes the token's ID as the S3 access key ID and the SHA-256 of the token's
value as the secret; the outputs are already in that form. To rotate the token,
run `terraform apply -replace=cloudflare_account_token.upload` and set both
secrets again. Uploads fail in between.

Now copy one of the [R2 workflows](../../workflows).

## Good to know

- If the workflow's repository is private, keep both **Send write tokens to
  workflows from pull requests** and **Send secrets to workflows from pull
  requests** off in its Actions settings: with the second on, a fork's pull
  request can take the upload token, which can read every report
  ([why](../../../docs/security.md#keep-two-settings-off)).
- Anyone who can edit the Access policy, read the bucket or get at the upload
  token can read the reports. See
  [security.md](../../../docs/security.md#showing-sensitive-values-show-sensitive).
- Terraform does not notice when someone switches the bucket's public `r2.dev`
  address on, which goes around Access: the Cloudflare provider does not read that
  setting (checked in 5.30.0). Look at it in the dashboard now and then: R2, the
  bucket, **Settings**, **Public Development URL** has to be disabled.
- Deletion runs about once a day, so a report can outlive `retention_days` by a
  day.
- The provider warns that the lifecycle rules and the `r2.dev` setting cannot be
  destroyed. They go with the bucket, which `terraform destroy` deletes only
  when it is empty.
- The template assumes a bucket without a
  [jurisdiction](https://developers.cloudflare.com/r2/reference/data-location/).
  With one, set `jurisdiction` on every R2 resource, use it in place of
  `default` in `token.tf`, and change the endpoint in the workflow.
- Without the Worker, "Re-run failed jobs" breaks the links of the jobs that
  were not re-run. [Re-run all jobs](../../../docs/site-layout.md#re-run-attempts)
  instead.

# R2 behind Cloudflare Access, with run history

The storage of [r2-access](../r2-access), read through the
[History Worker](../../../cf-worker/README.md): recent runs, the history of each
pull request and workspace, and links between the runs. The bucket has no public
hostname at all. The Worker reads it through a binding, and Access sits on the
Worker's hostname.

## Who owns what

Terraform owns what lasts and what decides who gets in: the bucket, its
lifecycle rules, the Access application and policy, and the upload token.
`wrangler deploy` owns the Worker: its code, its settings, its hostname and the
DNS record. Wrangler builds the TypeScript anyway, and a new version of the
Worker is then one command with no Terraform run and no bundle in the state. The
price is one manual step, copying the settings below.

## Before you start

The same as for [r2-access](../r2-access/README.md#before-you-start), and Node
22.18 or later. The Terraform token needs the same permissions, and you need the
same rights to create it. Wrangler signs in separately, with `npx wrangler login`.

## 1. Apply

```sh
cp terraform.tfvars.example terraform.tfvars   # then fill it in
terraform init
terraform apply
```

At least one of the `allowed_*` lists must be set, or Terraform stops. Give
`allowed_email_domains` only domains of your own, never a public mail provider:
Terraform refuses the best-known ones, not all of them. The
warning about the [state](../r2-access/README.md#apply) applies here too: it
holds a token that can read every report.

On GitHub Enterprise Server, set `github_origin` to your server's origin. The
Worker leaves out links to runs, pull requests and commits on any other origin
than this one, and empty means github.com.

Access now guards the hostname, though nothing answers there yet. Keep this
order: the Worker must not be deployed first.

## 2. Deploy the Worker

Get a checkout of tf-diff-viz. A copy of `cf-worker/` alone is not enough: its
tests run the report action from the same checkout. In this template's
directory, print the settings:

```sh
terraform output -raw wrangler_settings
```

Put `routes`, `r2_buckets` and `vars` into the checkout's
`cf-worker/wrangler.jsonc`, in place of the keys of the same name (`routes` is
commented out there). `vars` holds every variable this setup needs: `BASE_PATH`
is for a Worker that shares its hostname, and here it has its own. Leave
`workers_dev` and `preview_urls` at `false`: Access guards the hostname, not a
`workers.dev` address. Then:

```sh
cd cf-worker
npm ci
npm run typecheck && npm test
npx wrangler deploy
```

`ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` make the Worker check the Access token
itself, so a request that got past Access is still refused. With only one of
them set it refuses everything.

Leave `REPORT_SANDBOX` at `strict` if any workflow uses `show-sensitive`. With
`same-origin`, one hostile file in the bucket could collect the unmasked values
of every report its reader can open and send them out. The Worker's README has
[both modes](../../../cf-worker/README.md#review-marks-and-the-report-frame) and
[what a hostile report can do](../../../cf-worker/README.md#what-a-hostile-report-can-do)
in each.

## 3. Check that it is closed

As in [r2-access](../r2-access/README.md#check-that-it-is-closed): the hostname
must redirect to your team's sign-in page, and someone who is not on the list
must be refused.

Check in the dashboard too, now and after anyone changed the bucket: R2, the
bucket, **Settings**, **Public Development URL** has to be disabled. That address
(`r2.dev`) goes around the Worker and Access, and Terraform does not notice when
someone switches it on, because the Cloudflare provider does not read the setting
(checked in 5.30.0).

## 4. Give the workflow its settings

The [same commands](../r2-access/README.md#give-the-workflow-its-settings) as for
r2-access. Copy one of the [R2 workflows](../../workflows) and follow every
`# OPTION history-worker` in it, which switches `workspace-url` (and `report-url`)
to the `/view/` form.

If the workflow's repository is private, keep both **Send write tokens to
workflows from pull requests** and **Send secrets to workflows from pull
requests** off in its Actions settings: with the second on, a fork's pull request
can take the upload token, which can read every report
([why](../../../docs/security.md#keep-two-settings-off)).

## Moving from r2-access

The resources have the same names in both templates. Replace the `.tf` files,
keep the state, drop `zone_id` and add `access_team_domain`, then apply: this
removes the bucket's own domain and keeps the bucket, the token and the Access
application. Deploy the Worker after that. It cannot take the hostname while the
bucket still holds it, so the links are down in between.

## If the Access application is replaced or deleted

Terraform does not manage the Worker's hostname, so it cannot take it down first,
as r2-access does with the bucket's. While there is no application, whether
Terraform is replacing it or someone deleted it in the dashboard, only the Worker
itself refuses requests. With `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` both set, it
answers 403 to every request without a valid Access token for that application.
With either one empty it answers 500 to every request and serves nothing, so a
Worker deployed without them is closed, not open. Deploy with the settings that
Terraform prints, and leave `ACCESS_IN_FRONT_IS_ONLY_CHECK` unset: set to
`true` it turns the Worker's own token check off.

A new application has a
[new AUD tag](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/#get-your-aud-tag),
so the Worker goes on refusing everyone, your readers too. Run
`terraform output -raw wrangler_settings` again, put the new `ACCESS_AUD` into
`wrangler.jsonc` and deploy.

## Changing the hostname, or removing it all

Set the new hostname and apply, then put it into `wrangler.jsonc` and deploy.
Between the two the old hostname is without Access, and the Worker's own token
check is what refuses requests there.

To remove everything, delete the Worker first (`npx wrangler delete` in
`cf-worker/`), then run `terraform destroy`. The bucket must be empty.

The [notes](../r2-access/README.md#good-to-know) on deletion, provider warnings
and jurisdictions apply here too. With a jurisdiction, set it on the binding in
`wrangler.jsonc` as well.

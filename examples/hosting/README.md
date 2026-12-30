# Private storage for the reports

Terraform for a private bucket that the report action's
[`site-dir`](../../docs/site-layout.md) tree is uploaded to. Copy one directory
into your infrastructure repository and follow its README.

| Template | Who can open a report | History |
| --- | --- | --- |
| [r2-access](r2-access) | people your Cloudflare Access policy lets in | no |
| [r2-access-history](r2-access-history) | the same | yes, a [read-only Worker](../../cf-worker/README.md) in front of the bucket |
| [s3-private](s3-private) | people who can sign in to the AWS account; optionally, for up to 12 hours, whoever holds a link | no |

Then take a [workflow](../workflows) that publishes to it.

The templates carry no `.terraform.lock.hcl`: `terraform init` writes one for
the current provider and your platforms. Commit it in your repository. A lock
file shipped here would only pin you to an old provider.

[`tests/`](tests) checks that the templates stay closed, against a mocked
Cloudflare and AWS, in this repository's CI. You do not need to copy it.

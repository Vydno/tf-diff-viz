# The key the workflow uploads with: read and write objects in this bucket, and
# nothing else in the account.

data "cloudflare_account_api_token_permission_groups_list" "all" {
  account_id = var.account_id
}

locals {
  # Null, and so an error, if Cloudflare ever renames the permission.
  object_write_id = one([
    for group in data.cloudflare_account_api_token_permission_groups_list.all.result : group.id
    if group.name == "Workers R2 Storage Bucket Item Write"
  ])
}

resource "cloudflare_account_token" "upload" {
  account_id = var.account_id
  name       = "tf-diff-viz upload to ${var.bucket_name}"

  policies = [{
    effect            = "allow"
    permission_groups = [{ id = local.object_write_id }]
    resources = jsonencode({
      # "default" is the jurisdiction of a bucket created without one.
      "com.cloudflare.edge.r2.bucket.${var.account_id}_default_${cloudflare_r2_bucket.reports.name}" = "*"
    })
  }]
}

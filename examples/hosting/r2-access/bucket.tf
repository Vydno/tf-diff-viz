resource "cloudflare_r2_bucket" "reports" {
  account_id = var.account_id
  name       = var.bucket_name
}

# The bucket's public r2.dev address would bypass Access. It is off for a new
# bucket; this turns it off again if someone switches it on.
resource "cloudflare_r2_managed_domain" "off" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.reports.name
  enabled     = false
}

resource "cloudflare_r2_bucket_lifecycle" "reports" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.reports.name

  # This is the bucket's whole list of rules, so it also restates the one R2
  # gives every bucket for unfinished uploads.
  rules = concat(
    # The pages and the index of them expire together, or the index would list
    # pages that are gone. See docs/site-layout.md in tf-diff-viz.
    [for prefix in ["runs/", "index/"] : {
      id         = "expire-${trimsuffix(prefix, "/")}"
      enabled    = true
      conditions = { prefix = prefix }
      delete_objects_transition = {
        condition = {
          type    = "Age"
          max_age = var.retention_days * 24 * 60 * 60 # seconds
        }
      }
    }],
    [{
      id         = "abort-unfinished-uploads"
      enabled    = true
      conditions = { prefix = "" }
      abort_multipart_uploads_transition = {
        condition = {
          type    = "Age"
          max_age = 7 * 24 * 60 * 60
        }
      }
    }],
  )
}

# Connecting a hostname makes the bucket public on it. Access has to be there
# first, and has to be the last thing to go.
resource "cloudflare_r2_custom_domain" "reports" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.reports.name
  zone_id     = var.zone_id
  domain      = var.hostname
  enabled     = true
  min_tls     = "1.2"

  depends_on = [cloudflare_zero_trust_access_application.reports]

  lifecycle {
    # Without this, replacing the application deletes it and makes a new one
    # while the bucket still answers on the hostname, open to everyone, and
    # it stays open if the second step fails. The ID is the same after an update
    # in place, so a change of readers or session length leaves the domain alone.
    replace_triggered_by = [cloudflare_zero_trust_access_application.reports.id]
  }
}

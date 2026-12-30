# Who may read the reports. Apply this before the Worker is deployed. Terraform
# does not manage the Worker's hostname, so while the application is replaced or
# gone, only the Worker's own token check refuses requests. See README.md.

locals {
  # A reader has to match one of these.
  readers = concat(
    [for email in var.allowed_emails : { email = { email = email } }],
    [for domain in var.allowed_email_domains : { email_domain = { domain = domain } }],
    [for id in var.allowed_access_group_ids : { group = { id = id } }],
  )
}

resource "cloudflare_zero_trust_access_policy" "readers" {
  account_id = var.account_id
  name       = "tf-diff-viz report readers"
  decision   = "allow"
  include    = local.readers

  lifecycle {
    precondition {
      condition     = length(local.readers) > 0
      error_message = "Nobody is allowed in yet. Set allowed_emails, allowed_email_domains or allowed_access_group_ids."
    }
  }
}

resource "cloudflare_zero_trust_access_application" "reports" {
  account_id = var.account_id
  name       = "tf-diff-viz reports"
  type       = "self_hosted"

  # The whole hostname, with no path that could be left out.
  destinations = [{
    type = "public"
    uri  = var.hostname
  }]

  policies = [{
    id         = cloudflare_zero_trust_access_policy.readers.id
    precedence = 1
  }]

  session_duration           = var.session_duration
  http_only_cookie_attribute = true
}

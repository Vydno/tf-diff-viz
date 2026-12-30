# The settings that Terraform prints for the History Worker. The Worker checks the
# Access token itself, and it can only do that with both ACCESS_ values. Everything
# is mocked and limited as in access.tftest.hcl; "apply" creates nothing.

mock_provider "cloudflare" {}

variables {
  account_id         = "00000000000000000000000000000000"
  access_team_domain = "https://your-team.cloudflareaccess.com"
  hostname           = "plans.example.com"
  allowed_emails     = ["devops@example.com"]
}

run "worker_checks_the_access_token" {
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports, cloudflare_r2_bucket.reports]
  }
  override_resource {
    target = cloudflare_zero_trust_access_application.reports
    values = { aud = "audience-of-the-application" }
  }
  assert {
    condition     = jsondecode(output.wrangler_settings).vars.ACCESS_AUD == "audience-of-the-application"
    error_message = "ACCESS_AUD is not the audience of the Access application."
  }
  assert {
    condition     = jsondecode(output.wrangler_settings).vars.ACCESS_TEAM_DOMAIN == "https://your-team.cloudflareaccess.com"
    error_message = "ACCESS_TEAM_DOMAIN is not the team domain."
  }
  assert {
    condition     = jsondecode(output.wrangler_settings).vars.REPORT_SANDBOX == "strict"
    error_message = "The report frame is not in its strict sandbox."
  }
  assert {
    condition     = [for route in jsondecode(output.wrangler_settings).routes : route.pattern] == ["plans.example.com"]
    error_message = "The Worker is not only on the hostname that Access covers."
  }
}

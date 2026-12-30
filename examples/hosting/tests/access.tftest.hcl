# The checks on who may read the reports, for r2-access and r2-access-history.
# Cloudflare is mocked: no credentials, and no calls to it.
#
# The tests are not in the templates' own directories because Terraform 1.6
# refuses to initialise a directory that holds a test with a mock provider.
# .github/workflows/templates.yml copies them in and runs them.
#
# Every run is limited to the Access application and what it needs: the upload
# token looks up a permission in a list, and a mocked list is always empty.

mock_provider "cloudflare" {}

variables {
  account_id         = "00000000000000000000000000000000"
  zone_id            = "00000000000000000000000000000000"       # r2-access only
  access_team_domain = "https://your-team.cloudflareaccess.com" # r2-access-history only
  hostname           = "plans.example.com"
  allowed_emails     = ["devops@example.com"]
}

run "nobody_allowed" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_emails = []
  }
  expect_failures = [cloudflare_zero_trust_access_policy.readers]
}

run "group_id" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_emails           = []
    allowed_access_group_ids = ["00000000-0000-4000-8000-000000000000"]
  }
  assert {
    condition     = one(cloudflare_zero_trust_access_policy.readers.include).group.id == "00000000-0000-4000-8000-000000000000"
    error_message = "The group did not reach the policy."
  }
}

run "group_id_empty" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_access_group_ids = [""]
  }
  expect_failures = [var.allowed_access_group_ids]
}

run "group_id_name" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_access_group_ids = ["everyone"]
  }
  expect_failures = [var.allowed_access_group_ids]
}

run "group_id_without_hyphens" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_access_group_ids = ["00000000000040008000000000000000"]
  }
  expect_failures = [var.allowed_access_group_ids]
}

run "email_domain" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_emails        = []
    allowed_email_domains = ["example.com", "mail.example.com"]
  }
  assert {
    condition     = toset([for rule in cloudflare_zero_trust_access_policy.readers.include : rule.email_domain.domain]) == toset(["example.com", "mail.example.com"])
    error_message = "The domains did not reach the policy."
  }
}

run "email_domain_public" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_email_domains = ["example.com", "gmail.com"]
  }
  expect_failures = [var.allowed_email_domains]
}

run "email_domain_public_uppercase" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    allowed_email_domains = ["Outlook.com"]
  }
  expect_failures = [var.allowed_email_domains]
}

run "session_default" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  assert {
    condition     = cloudflare_zero_trust_access_application.reports.session_duration == "24h"
    error_message = "The default session is not 24h."
  }
}

run "session_mixed_units" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "1h30m"
  }
}

run "session_immediate_timeout" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "0s"
  }
}

run "session_longest" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "720h"
  }
}

run "session_too_long" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "720h1s"
  }
  expect_failures = [var.session_duration]
}

run "session_a_year" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "8760h"
  }
  expect_failures = [var.session_duration]
}

run "session_days" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = "7d"
  }
  expect_failures = [var.session_duration]
}

run "session_empty" {
  command = plan
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports]
  }
  variables {
    session_duration = ""
  }
  expect_failures = [var.session_duration]
}

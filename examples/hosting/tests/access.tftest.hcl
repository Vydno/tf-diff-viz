# Who may read the reports and when they expire, for r2-access and
# r2-access-history.
# Cloudflare is mocked: no credentials, and no calls to it.
#
# The tests are not in the templates' own directories because Terraform 1.6
# refuses to initialise a directory that holds a test with a mock provider.
# .github/workflows/templates.yml copies them in and runs them.
#
# Every run is limited to what it checks: the upload token looks up a permission
# in a list, and a mocked list is always empty. __tests__/examples.test.ts reads
# the token's rights from token.tf instead.

mock_provider "cloudflare" {}

variables {
  account_id         = "00000000000000000000000000000000"
  zone_id            = "00000000000000000000000000000000"       # r2-access only
  access_team_domain = "https://your-team.cloudflareaccess.com" # r2-access-history only
  hostname           = "plans.example.com"
  allowed_emails     = ["devops@example.com"]
}

run "closed" {
  plan_options {
    target = [cloudflare_zero_trust_access_application.reports, cloudflare_r2_managed_domain.off]
  }
  assert {
    condition     = cloudflare_zero_trust_access_policy.readers.decision == "allow"
    error_message = "The policy does not ask for a sign-in: any other decision than allow opens the reports or locks everyone out."
  }
  assert {
    condition     = [for rule in cloudflare_zero_trust_access_policy.readers.include : rule.email.email] == ["devops@example.com"]
    error_message = "The policy lets in someone else than the people listed."
  }
  assert {
    condition     = [for policy in cloudflare_zero_trust_access_application.reports.policies : policy.id] == [cloudflare_zero_trust_access_policy.readers.id]
    error_message = "The application uses another policy than the one checked here."
  }
  assert {
    condition     = [for d in cloudflare_zero_trust_access_application.reports.destinations : "${d.type} ${d.uri}"] == ["public plans.example.com"]
    error_message = "The application does not cover the whole hostname."
  }
  assert {
    condition     = cloudflare_r2_managed_domain.off.enabled == false && cloudflare_r2_managed_domain.off.bucket_name == cloudflare_r2_bucket.reports.name
    error_message = "The bucket's r2.dev address is on, which goes around Access."
  }
}

run "reports_expire" {
  plan_options {
    target = [cloudflare_r2_bucket_lifecycle.reports]
  }
  variables {
    retention_days = 14
  }
  assert {
    condition     = join(" ", cloudflare_r2_bucket_lifecycle.reports.rules[*].id) == "abort-unfinished-uploads expire-index expire-runs"
    error_message = "The rules are not sorted by id, so every plan would show a change."
  }
  assert {
    condition = {
      for rule in cloudflare_r2_bucket_lifecycle.reports.rules :
      rule.conditions.prefix => rule.delete_objects_transition.condition.max_age
      if rule.enabled && rule.delete_objects_transition != null
    } == { "runs/" = 14 * 86400, "index/" = 14 * 86400 }
    error_message = "runs/ and index/ do not expire together after retention_days."
  }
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

# The bucket's hostname has to go down before its Access application is replaced,
# or the bucket is public in between. Everything is mocked and limited as in
# access.tftest.hcl; "apply" creates nothing.

mock_provider "cloudflare" {}

variables {
  account_id     = "00000000000000000000000000000000"
  zone_id        = "00000000000000000000000000000000"
  hostname       = "plans.example.com"
  allowed_emails = ["devops@example.com"]
}

# Every run has values of its own for what Cloudflare would make up. A resource
# that is created takes them, one that is updated or left alone keeps the old
# ones, and that is how a run can tell which happened.

run "create" {
  plan_options {
    target = [cloudflare_r2_custom_domain.reports]
  }
  override_resource {
    target = cloudflare_zero_trust_access_application.reports
    values = { id = "application-1" }
  }
  override_resource {
    target = cloudflare_r2_custom_domain.reports
    values = { zone_name = "domain-1" }
  }
  assert {
    condition     = cloudflare_r2_custom_domain.reports.zone_name == "domain-1"
    error_message = "The mocked domain was not created."
  }
}

run "update_in_place_keeps_the_domain" {
  plan_options {
    target = [cloudflare_r2_custom_domain.reports]
  }
  variables {
    allowed_emails   = ["someone-else@example.com"]
    session_duration = "8h"
  }
  override_resource {
    target = cloudflare_zero_trust_access_application.reports
    values = { id = "application-2" }
  }
  override_resource {
    target = cloudflare_r2_custom_domain.reports
    values = { zone_name = "domain-2" }
  }
  assert {
    condition     = cloudflare_zero_trust_access_application.reports.id == "application-1" && cloudflare_zero_trust_access_application.reports.session_duration == "8h"
    error_message = "The application was not updated in place, so this run tests nothing."
  }
  assert {
    condition     = cloudflare_r2_custom_domain.reports.zone_name == "domain-1"
    error_message = "An update of the application in place replaced the domain."
  }
}

run "replacing_the_application_replaces_the_domain" {
  plan_options {
    target  = [cloudflare_r2_custom_domain.reports]
    replace = [cloudflare_zero_trust_access_application.reports]
  }
  override_resource {
    target = cloudflare_zero_trust_access_application.reports
    values = { id = "application-3" }
  }
  override_resource {
    target = cloudflare_r2_custom_domain.reports
    values = { zone_name = "domain-3" }
  }
  assert {
    condition     = cloudflare_zero_trust_access_application.reports.id == "application-3"
    error_message = "The application was not replaced, so this run tests nothing."
  }
  assert {
    condition     = cloudflare_r2_custom_domain.reports.zone_name == "domain-3"
    error_message = "The application was replaced and the domain stayed up: the bucket was public in between."
  }
}

run "renaming_the_hostname_replaces_both" {
  plan_options {
    target = [cloudflare_r2_custom_domain.reports]
  }
  variables {
    hostname = "reports.example.com"
  }
  override_resource {
    target = cloudflare_zero_trust_access_application.reports
    values = { id = "application-4" }
  }
  override_resource {
    target = cloudflare_r2_custom_domain.reports
    values = { zone_name = "domain-4" }
  }
  assert {
    condition     = cloudflare_zero_trust_access_application.reports.id == "application-4"
    error_message = "The application was moved in place: Access left the old hostname while the bucket still answered there."
  }
  assert {
    condition     = cloudflare_r2_custom_domain.reports.zone_name == "domain-4" && cloudflare_r2_custom_domain.reports.domain == "reports.example.com"
    error_message = "The bucket's domain was not replaced along with the application."
  }
}

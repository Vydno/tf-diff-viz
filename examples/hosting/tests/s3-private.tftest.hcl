# The bucket stays private and the upload role stays narrow. AWS is mocked: no
# credentials, and "apply" creates nothing. See access.tftest.hcl for why the
# tests are not in the template's own directory.

mock_provider "aws" {
  override_resource {
    target = aws_s3_bucket.reports
    values = { arn = "arn:aws:s3:::example-org-tf-diff-viz-reports" }
  }

  # A mocked policy document has no real JSON. Each gets its own, to tell which
  # one ends up on the bucket and on the role.
  override_data {
    target = data.aws_iam_policy_document.tls_only
    values = { json = "{\"mock\":\"tls_only\"}" }
  }
  override_data {
    target = data.aws_iam_policy_document.trust
    values = { json = "{\"mock\":\"trust\"}" }
  }
  override_data {
    target = data.aws_iam_policy_document.upload
    values = { json = "{\"mock\":\"upload\"}" }
  }
}

variables {
  region                   = "eu-west-1"
  bucket_name              = "example-org-tf-diff-viz-reports"
  github_repository        = "example-org/infrastructure"
  github_oidc_provider_arn = "arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com"
  retention_days           = 14
}

run "bucket_is_private" {
  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.reports.block_public_acls,
      aws_s3_bucket_public_access_block.reports.block_public_policy,
      aws_s3_bucket_public_access_block.reports.ignore_public_acls,
      aws_s3_bucket_public_access_block.reports.restrict_public_buckets,
    ])
    error_message = "Public access is not fully blocked."
  }
  assert {
    condition     = aws_s3_bucket_public_access_block.reports.bucket == aws_s3_bucket.reports.id
    error_message = "The public access block is not on the reports bucket."
  }
  assert {
    condition     = length(data.aws_iam_policy_document.tls_only.statement) == 1 && data.aws_iam_policy_document.tls_only.statement[0].effect == "Deny"
    error_message = "The bucket policy does more than deny."
  }
  assert {
    condition = (
      data.aws_iam_policy_document.tls_only.statement[0].actions == toset(["s3:*"]) &&
      data.aws_iam_policy_document.tls_only.statement[0].resources == toset([aws_s3_bucket.reports.arn, "${aws_s3_bucket.reports.arn}/*"]) &&
      [for c in data.aws_iam_policy_document.tls_only.statement[0].condition : "${c.test} ${c.variable} ${join(",", c.values)}"] == ["Bool aws:SecureTransport false"]
    )
    error_message = "Plain HTTP is not denied for the whole bucket."
  }
  assert {
    condition     = aws_s3_bucket_policy.tls_only.policy == data.aws_iam_policy_document.tls_only.json
    error_message = "The bucket has another policy than the one checked here."
  }
}

run "reports_expire" {
  assert {
    condition = {
      for rule in aws_s3_bucket_lifecycle_configuration.reports.rule :
      rule.filter[0].prefix => "${rule.status} ${rule.expiration[0].days}"
    } == { "runs/" = "Enabled 14", "index/" = "Enabled 14" }
    error_message = "runs/ and index/ do not expire together after retention_days."
  }
}

run "only_pull_requests_of_one_repository" {
  assert {
    condition = length(data.aws_iam_policy_document.trust.statement) == 1 && {
      for c in data.aws_iam_policy_document.trust.statement[0].condition : c.variable => "${c.test} ${join(",", c.values)}"
      } == {
      "token.actions.githubusercontent.com:aud" = "StringEquals sts.amazonaws.com"
      "token.actions.githubusercontent.com:sub" = "StringEquals repo:example-org/infrastructure:pull_request"
    }
    error_message = "The role trusts more than pull requests of one repository."
  }
  assert {
    condition     = aws_iam_role.upload.assume_role_policy == data.aws_iam_policy_document.trust.json
    error_message = "The role has another trust policy than the one checked here."
  }
}

run "repository_wildcard" {
  command = plan
  variables {
    github_repository = "example-org/*"
  }
  expect_failures = [var.github_repository]
}

run "role_only_writes_reports" {
  assert {
    condition = [
      for s in data.aws_iam_policy_document.upload.statement : join(" ", concat(sort(s.actions), sort(s.resources)))
      ] == [
      "s3:PutObject ${aws_s3_bucket.reports.arn}/index/* ${aws_s3_bucket.reports.arn}/runs/*",
    ]
    error_message = "The role can do something else than write under runs/ and index/."
  }
  assert {
    condition     = aws_iam_role_policy.upload.policy == data.aws_iam_policy_document.upload.json
    error_message = "The role has another policy than the one checked here."
  }
  assert {
    condition     = aws_iam_role.upload.max_session_duration == 3600
    error_message = "The role's session is longer than an hour without presigned links."
  }
}

run "presigned_links_add_reading_runs" {
  variables {
    presigned_link_hours = 12
  }
  assert {
    condition = [
      for s in data.aws_iam_policy_document.upload.statement : join(" ", concat(sort(s.actions), sort(s.resources)))
      ] == [
      "s3:PutObject ${aws_s3_bucket.reports.arn}/index/* ${aws_s3_bucket.reports.arn}/runs/*",
      "s3:GetObject ${aws_s3_bucket.reports.arn}/runs/*",
    ]
    error_message = "presigned_link_hours adds something else than reading runs/."
  }
}

# The account's GitHub OIDC provider is shared, and whatever Terraform creates
# here, `terraform destroy` deletes.

run "takes_the_existing_provider" {
  assert {
    condition     = length(aws_iam_openid_connect_provider.github) == 0
    error_message = "The template creates an OIDC provider that nobody asked for, and destroy would delete it."
  }
  assert {
    condition     = one(data.aws_iam_policy_document.trust.statement[0].principals).identifiers == toset([var.github_oidc_provider_arn])
    error_message = "The role does not trust the provider that was passed."
  }
}

run "no_provider_given" {
  command = plan
  variables {
    github_oidc_provider_arn = null
  }
  expect_failures = [data.aws_iam_policy_document.trust]
}

run "provider_given_and_created" {
  command = plan
  variables {
    create_github_oidc_provider = true
  }
  expect_failures = [data.aws_iam_policy_document.trust]
}

run "creates_a_provider_when_told_to" {
  variables {
    github_oidc_provider_arn    = null
    create_github_oidc_provider = true
  }
  assert {
    condition     = one(aws_iam_openid_connect_provider.github).url == "https://token.actions.githubusercontent.com"
    error_message = "The provider was not created."
  }
  assert {
    condition     = one(data.aws_iam_policy_document.trust.statement[0].principals).identifiers == toset([one(aws_iam_openid_connect_provider.github).arn])
    error_message = "The role does not trust the provider that was created."
  }
}

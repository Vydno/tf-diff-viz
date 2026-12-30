# The role the workflow uploads with. GitHub proves which repository a job runs
# in through OIDC, so there is no long-lived AWS key to store or rotate.

# An AWS account has one GitHub provider, and every role in it that trusts GitHub
# depends on it. If Terraform creates it here, `terraform destroy`, and setting
# create_github_oidc_provider back to false, delete it for all of them. See
# "Removing it" in README.md first.
resource "aws_iam_openid_connect_provider" "github" {
  count = var.create_github_oidc_provider ? 1 : 0

  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

locals {
  oidc_provider_arn = var.create_github_oidc_provider ? one(aws_iam_openid_connect_provider.github[*].arn) : var.github_oidc_provider_arn
}

data "aws_iam_policy_document" "trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [local.oidc_provider_arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # Only pull request runs of this one repository. The subject does not say
    # whether a pull request came from a fork. By default a fork's run gets no OIDC
    # token, but in a private repository "Send write tokens to workflows from pull
    # requests" may change that: keep it off. See README.md.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_repository}:pull_request"]
    }
  }

  lifecycle {
    precondition {
      condition     = var.create_github_oidc_provider == (var.github_oidc_provider_arn == null)
      error_message = "Set github_oidc_provider_arn to the account's GitHub OIDC provider. Only if the account has none, set create_github_oidc_provider = true instead. Not both."
    }
  }
}

data "aws_iam_policy_document" "upload" {
  statement {
    sid       = "WriteReports"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.reports.arn}/runs/*", "${aws_s3_bucket.reports.arn}/index/*"]
  }

  # A presigned link carries the rights of whoever signed it, so a role that
  # signs links to reports must be able to read them.
  dynamic "statement" {
    for_each = var.presigned_link_hours > 0 ? [1] : []

    content {
      sid       = "ReadReportsToSignLinks"
      actions   = ["s3:GetObject"]
      resources = ["${aws_s3_bucket.reports.arn}/runs/*"]
    }
  }
}

resource "aws_iam_role" "upload" {
  name                 = "${substr(var.bucket_name, 0, 57)}-upload" # at most 64 characters
  description          = "Uploads tf-diff-viz reports from ${var.github_repository}"
  assume_role_policy   = data.aws_iam_policy_document.trust.json
  max_session_duration = max(1, var.presigned_link_hours) * 3600
}

resource "aws_iam_role_policy" "upload" {
  name   = "upload-reports"
  role   = aws_iam_role.upload.id
  policy = data.aws_iam_policy_document.upload.json
}

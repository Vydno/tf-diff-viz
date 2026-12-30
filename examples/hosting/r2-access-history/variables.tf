variable "account_id" {
  description = "Cloudflare account ID that owns the bucket, the token and the Access application."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "account_id must be 32 lowercase hex characters."
  }
}

variable "hostname" {
  description = "Hostname of the History Worker, for example plans.example.com. Its zone must be in the same account."
  type        = string

  validation {
    condition     = can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.hostname))
    error_message = "hostname must be a bare lowercase hostname: no scheme, path or wildcard."
  }
}

variable "access_team_domain" {
  description = "Your Zero Trust team domain, https://<team>.cloudflareaccess.com. The Worker checks Access tokens against it."
  type        = string

  validation {
    condition     = can(regex("^https://[a-z0-9-]+\\.cloudflareaccess\\.com$", var.access_team_domain))
    error_message = "access_team_domain must look like https://your-team.cloudflareaccess.com, without a trailing slash."
  }
}

variable "github_origin" {
  description = "Where the Worker's links to runs, pull requests and commits may go. Empty for github.com; for GitHub Enterprise Server its origin, for example https://github.example.com."
  type        = string
  default     = ""

  validation {
    condition     = var.github_origin == "" || can(regex("^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]+)?$", var.github_origin))
    error_message = "github_origin must be empty or look like https://github.example.com, without a path or a trailing slash."
  }
}

variable "bucket_name" {
  description = "Name of the R2 bucket to create."
  type        = string
  default     = "tf-diff-viz-reports"
}

variable "retention_days" {
  description = "Days until a report is deleted. One number for runs/ and index/, which must expire together."
  type        = number
  default     = 30

  validation {
    condition     = var.retention_days >= 1 && floor(var.retention_days) == var.retention_days
    error_message = "retention_days must be a whole number, 1 or more."
  }
}

# Who may read the reports. All three lists are empty by default and Terraform
# refuses to continue until one is not, so there is no way to publish to
# everyone by leaving something out.

variable "allowed_emails" {
  description = "Email addresses that may read the reports."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for email in var.allowed_emails : can(regex("^[^@\\s*]+@[^@\\s*]+$", email))])
    error_message = "allowed_emails must hold full addresses, without wildcards."
  }
}

variable "allowed_email_domains" {
  description = "Email domains whose every user may read the reports, for example example.com. Never a public mail provider."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for domain in var.allowed_email_domains : can(regex("^[^@\\s*]+\\.[^@\\s*]+$", domain))])
    error_message = "allowed_email_domains must hold bare domains, without @ or wildcards."
  }
}

variable "allowed_access_group_ids" {
  description = "IDs of Access groups that may read the reports. An Access group can wrap a group of your identity provider."
  type        = list(string)
  default     = []
}

variable "session_duration" {
  description = "How long a reader stays signed in, for example 8h. Shorter is safer."
  type        = string
  default     = "24h"
}

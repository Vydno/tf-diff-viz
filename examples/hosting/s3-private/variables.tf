variable "region" {
  description = "AWS region of the bucket."
  type        = string
}

variable "bucket_name" {
  description = "Name of the S3 bucket to create. Bucket names are global, so include your organisation's name."
  type        = string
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

variable "github_repository" {
  description = "The one repository that may upload, exactly as in the OIDC subject: owner/repo, or owner@id/repo@id for a repository with immutable subject claims. See README.md."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9-]+(@[0-9]+)?/[A-Za-z0-9._-]+(@[0-9]+)?$", var.github_repository))
    error_message = "github_repository must be owner/repo or owner@id/repo@id, without wildcards."
  }
}

variable "github_oidc_provider_arn" {
  description = "ARN of the account's existing GitHub OIDC provider. Required, unless create_github_oidc_provider is true."
  type        = string
  default     = null
}

variable "create_github_oidc_provider" {
  description = "Create the account's GitHub OIDC provider. Only for an account that has none: AWS allows one, and terraform destroy then deletes it for every role that uses it. See README.md."
  type        = bool
  default     = false
}

variable "presigned_link_hours" {
  description = "0 (default): the upload role cannot read reports back. 1 to 12: it can, so the workflow can sign links, and its session may last this long."
  type        = number
  default     = 0

  validation {
    condition     = contains(range(13), var.presigned_link_hours)
    error_message = "presigned_link_hours must be a whole number from 0 to 12, the longest session a role allows."
  }
}

output "bucket" {
  description = "GitHub variable R2_BUCKET."
  value       = cloudflare_r2_bucket.reports.name
}

output "account_id" {
  description = "GitHub variable R2_ACCOUNT_ID, the first part of the S3 endpoint."
  value       = var.account_id
}

output "base_url" {
  description = "GitHub variable PLANS_URL, the root of every report link."
  value       = "https://${var.hostname}"
}

output "r2_access_key_id" {
  description = "GitHub secret R2_ACCESS_KEY_ID. R2 uses the token's ID as the S3 access key ID."
  value       = cloudflare_account_token.upload.id
  sensitive   = true
}

output "r2_secret_access_key" {
  description = "GitHub secret R2_SECRET_ACCESS_KEY. R2 uses the SHA-256 of the token's value as the S3 secret."
  value       = sha256(cloudflare_account_token.upload.value)
  sensitive   = true
}

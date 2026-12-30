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

output "wrangler_settings" {
  description = "The settings to put into cf-worker/wrangler.jsonc, in place of the keys of the same name."
  value = jsonencode({
    routes = [{ pattern = var.hostname, custom_domain = true }]
    r2_buckets = [{
      binding     = "BUCKET"
      bucket_name = cloudflare_r2_bucket.reports.name
    }]
    vars = {
      REPORT_SANDBOX     = "strict" # keep it with show-sensitive, see README.md
      GITHUB_ORIGIN      = var.github_origin
      ACCESS_TEAM_DOMAIN = var.access_team_domain
      ACCESS_AUD         = cloudflare_zero_trust_access_application.reports.aud
    }
  })
}

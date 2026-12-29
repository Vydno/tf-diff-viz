output "bucket" {
  description = "GitHub variable PLANS_BUCKET."
  value       = aws_s3_bucket.reports.id
}

output "region" {
  description = "GitHub variable PLANS_REGION."
  value       = var.region
}

output "upload_role_arn" {
  description = "GitHub variable PLANS_UPLOAD_ROLE."
  value       = aws_iam_role.upload.arn
}

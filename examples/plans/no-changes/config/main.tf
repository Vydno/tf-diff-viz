resource "aws_route53_zone" "staging" {
  name = "staging.orchard.example"
}

resource "aws_route53_record" "app" {
  zone_id = aws_route53_zone.staging.zone_id
  name    = "app.staging.orchard.example"
  type    = "A"
  ttl     = 300
  records = ["192.0.2.10"]
}

resource "aws_s3_bucket" "assets" {
  bucket = "orchard-staging-assets"
}

resource "aws_s3_bucket_public_access_block" "assets" {
  bucket = aws_s3_bucket.assets.bucket

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudwatch_log_group" "app" {
  name              = "/orchard/staging/app"
  retention_in_days = 14
}

resource "aws_sns_topic" "alerts" {
  name = "orchard-staging-alerts"
}

output "assets_bucket" {
  value = aws_s3_bucket.assets.bucket
}

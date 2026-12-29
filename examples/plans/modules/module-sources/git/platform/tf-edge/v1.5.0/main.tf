terraform {
  required_providers {
    aws = {
      source                = "hashicorp/aws"
      configuration_aliases = [aws.us_east_1]
    }
  }
}

variable "name" { type = string }
variable "hostname" { type = string }
variable "origin" { type = string }

resource "aws_acm_certificate" "this" {
  provider = aws.us_east_1

  domain_name       = var.hostname
  validation_method = "DNS"
}

module "waf" {
  source = "./modules/waf"

  providers = { aws = aws.us_east_1 }

  name       = var.name
  rate_limit = 1000
}

resource "aws_cloudfront_distribution" "this" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = var.name
  aliases         = [var.hostname]
  web_acl_id      = module.waf.arn
  http_version    = "http2and3"

  origin {
    origin_id   = "app"
    domain_name = var.origin

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id       = "app"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    forwarded_values {
      query_string = true
      cookies { forward = "none" }
    }
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate.this.arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

output "domain_name" {
  value = aws_cloudfront_distribution.this.domain_name
}

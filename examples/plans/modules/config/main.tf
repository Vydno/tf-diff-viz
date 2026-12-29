locals {
  zone_id = "0f1e2d3c4b5a69788796a5b4c3d2e1f0"
}

module "network" {
  source  = "registry.example.com/platform/network/aws"
  version = "~> 2.3"

  name     = "platform"
  cidr     = "10.40.0.0/16"
  zones    = ["eu-west-1a", "eu-west-1b"]
  flow_log = true
}

module "edge" {
  source = "git::https://git.example.com/platform/tf-edge.git?ref=v1.5.0"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  name     = "platform"
  hostname = "app.orchard.example"
  origin   = "origin.orchard.example"
}

module "observability" {
  source = "./modules/observability"

  service = "platform"
  notify  = "@slack-platform-alerts"
}

resource "cloudflare_dns_record" "app" {
  zone_id = local.zone_id
  name    = "app.orchard.example"
  type    = "CNAME"
  content = module.edge.domain_name
  ttl     = 1
  proxied = true
  comment = "Served by the edge module"
}

resource "cloudflare_dns_record" "origin" {
  zone_id = local.zone_id
  name    = "origin.orchard.example"
  type    = "A"
  content = "198.51.100.20"
  ttl     = 300
  proxied = false
}

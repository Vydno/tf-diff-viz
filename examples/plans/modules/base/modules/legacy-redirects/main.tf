terraform {
  required_providers {
    cloudflare = {
      source = "cloudflare/cloudflare"
    }
  }
}

variable "zone_id" { type = string }

resource "cloudflare_dns_record" "old_app" {
  zone_id = var.zone_id
  name    = "old-app.orchard.example"
  type    = "CNAME"
  content = "app.orchard.example"
  ttl     = 300
  proxied = false
}

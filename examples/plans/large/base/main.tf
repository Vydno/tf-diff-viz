locals {
  # Every domain runs the same six services.
  domains = [
    "accounts", "billing", "carts", "catalog", "checkout", "coupons",
    "inventory", "notifications", "orders", "payments", "pricing",
    "profiles", "returns", "reviews", "search", "shipping", "stores",
    "suppliers", "taxes", "wishlists",
  ]
  roles = {
    admin   = { port = 8081, replicas = 1, image = "3.8.0" }
    api     = { port = 8080, replicas = 4, image = "5.21.0" }
    events  = { port = 8082, replicas = 2, image = "4.2.1" }
    reports = { port = 8083, replicas = 1, image = "1.9.4" }
    sync    = { port = 8084, replicas = 2, image = "1.17.3" }
    worker  = { port = 8085, replicas = 3, image = "6.4.2" }
  }
  services = merge([
    for domain in local.domains : {
      for role, settings in local.roles : "${domain}-${role}" => merge(settings, { role = role })
    }
  ]...)
}

module "service" {
  source   = "./modules/service"
  for_each = local.services

  name     = each.key
  image    = "123456789012.dkr.ecr.eu-central-1.amazonaws.com/${each.value.role}:${each.value.image}"
  port     = each.value.port
  replicas = each.value.replicas
  vpc_id   = "vpc-0c1d2e3f4a5b6c7d8"
  subnets  = ["subnet-0aa1bb2cc3dd4ee5f", "subnet-0ff5ee4dd3cc2bb1a"]
}

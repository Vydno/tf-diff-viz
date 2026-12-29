module "network" {
  source = "./modules/network"

  name = "orchard-production"
  cidr = "10.20.0.0/16"

  private_subnets = {
    "eu-central-1a" = "10.20.0.0/20"
    "eu-central-1b" = "10.20.16.0/20"
    "eu-central-1c" = "10.20.32.0/20"
  }
}

module "api" {
  source = "./modules/service"

  name        = "orchard-api"
  image       = var.api_image
  port        = 3000
  cpu         = 1024
  memory      = 2048
  replicas    = 3
  vpc_id      = module.network.vpc_id
  subnet_ids  = module.network.private_subnet_ids
  alarm_topic = aws_sns_topic.alerts.arn

  environment = {
    CACHE_TTL_SECONDS = "60"
    DATABASE_HOST     = "orchard-production.db.orchard.example"
    LOG_LEVEL         = "debug"
  }

  policy_statements = [
    {
      Sid      = "ReadWriteAssets"
      Effect   = "Allow"
      Action   = ["s3:*"]
      Resource = "arn:aws:s3:::orchard-production-assets/*"
    },
    {
      Sid      = "PublishOrders"
      Effect   = "Allow"
      Action   = ["sqs:SendMessage"]
      Resource = "arn:aws:sqs:eu-central-1:123456789012:orchard-orders"
    },
  ]
}

module "worker" {
  source = "./modules/service"

  name        = "orchard-worker"
  image       = var.worker_image
  port        = 9090
  cpu         = 512
  memory      = 1024
  replicas    = 2
  vpc_id      = module.network.vpc_id
  subnet_ids  = module.network.private_subnet_ids
  alarm_topic = aws_sns_topic.alerts.arn

  environment = {
    DATABASE_HOST = "orchard-production.db.orchard.example"
    LOG_LEVEL     = "info"
    QUEUE_NAME    = "orchard-orders"
  }

  policy_statements = [
    {
      Sid      = "ConsumeOrders"
      Effect   = "Allow"
      Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
      Resource = "arn:aws:sqs:eu-central-1:123456789012:orchard-orders"
    },
  ]
}

module "database" {
  source = "./modules/database"

  name              = "orchard-production"
  password          = var.db_password
  allocated_storage = 100
  instance_class    = "db.r7g.large"
  read_replica      = false
  vpc_id            = module.network.vpc_id
  subnet_ids        = module.network.private_subnet_ids
}

resource "aws_s3_bucket" "static" {
  bucket = "orchard-production-assets"
}

resource "aws_sqs_queue" "orders" {
  name                       = "orchard-orders"
  visibility_timeout_seconds = 30
}

resource "aws_sns_topic" "alerts" {
  name = "orchard-production-alerts"
}

resource "aws_route53_zone" "public" {
  name = "orchard.example"
}

resource "aws_route53_record" "api" {
  zone_id = aws_route53_zone.public.zone_id
  name    = "api.orchard.example"
  type    = "A"
  ttl     = 300
  records = ["203.0.113.24"]
}

resource "aws_route53_record" "status" {
  zone_id = aws_route53_zone.public.zone_id
  name    = "status.orchard.example"
  type    = "CNAME"
  ttl     = 300
  records = ["status-pages.example.net"]
}

resource "aws_instance" "bastion" {
  ami                    = "ami-0a1b2c3d4e5f60718"
  instance_type          = "t4g.nano"
  subnet_id              = module.network.private_subnet_ids[0]
  vpc_security_group_ids = [module.api.security_group_id]
  user_data              = file("${path.module}/bastion.sh")

  tags = {
    Name = "orchard-production-bastion"
  }
}

# The nightly CSV export, replaced by the reporting service.
resource "aws_s3_bucket" "legacy_exports" {
  bucket = "orchard-production-legacy-exports"
}

resource "aws_cloudwatch_event_rule" "nightly_export" {
  name                = "orchard-nightly-export"
  description         = "Starts the nightly CSV export"
  schedule_expression = "cron(0 2 * * ? *)"
}

resource "aws_route53_record" "exports" {
  zone_id = aws_route53_zone.public.zone_id
  name    = "exports.orchard.example"
  type    = "CNAME"
  ttl     = 300
  records = ["orchard-production-legacy-exports.example.net"]
}

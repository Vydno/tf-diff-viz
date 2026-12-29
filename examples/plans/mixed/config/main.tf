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
  port        = 8080
  cpu         = 1024
  memory      = 2048
  replicas    = 4
  vpc_id      = module.network.vpc_id
  subnet_ids  = module.network.private_subnet_ids
  alarm_topic = aws_sns_topic.alerts.arn

  environment = {
    CACHE_TTL_SECONDS = "300"
    DATABASE_HOST     = "orchard-production.db.orchard.example"
    LOG_LEVEL         = "info"
    REQUEST_TIMEOUT   = "15s"
  }

  policy_statements = [
    {
      Sid      = "ReadWriteAssets"
      Effect   = "Allow"
      Action   = ["s3:GetObject", "s3:PutObject"]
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
  allocated_storage = 200
  instance_class    = "db.r7g.large"
  read_replica      = true
  vpc_id            = module.network.vpc_id
  subnet_ids        = module.network.private_subnet_ids
}

resource "aws_s3_bucket" "assets" {
  bucket = "orchard-production-assets"
}

moved {
  from = aws_s3_bucket.static
  to   = aws_s3_bucket.assets
}

resource "aws_sqs_queue" "orders" {
  name                       = "orchard-orders"
  visibility_timeout_seconds = 60

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.orders_dead_letter.arn
    maxReceiveCount     = 5
  })
}

resource "aws_sqs_queue" "orders_dead_letter" {
  name                      = "orchard-orders-dead-letter"
  message_retention_seconds = 1209600
}

resource "aws_sns_topic" "alerts" {
  name = "orchard-production-alerts"
}

resource "aws_cloudwatch_metric_alarm" "dead_letters" {
  alarm_name          = "orchard-orders-dead-letters"
  alarm_description   = "Orders are failing and landing in the dead letter queue."
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  statistic           = "Maximum"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  period              = 300
  evaluation_periods  = 1
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    QueueName = aws_sqs_queue.orders_dead_letter.name
  }
}

resource "aws_route53_zone" "public" {
  name = "orchard.example"
}

resource "aws_route53_record" "api" {
  zone_id = aws_route53_zone.public.zone_id
  name    = "api.orchard.example"
  type    = "A"
  ttl     = 60
  records = ["203.0.113.24", "203.0.113.25"]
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

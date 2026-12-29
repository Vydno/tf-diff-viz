locals {
  vpc_id  = "vpc-0b7c1d2e3f4a5b6c7"
  subnets = ["subnet-01a2b3c4d5e6f7081", "subnet-09f8e7d6c5b4a3021"]
}

resource "aws_security_group" "payments" {
  name        = "payments-api"
  description = "Traffic to the payments API"
  vpc_id      = local.vpc_id

  ingress {
    description = "HTTPS from the load balancer"
    protocol    = "tcp"
    from_port   = 443
    to_port     = 443
    cidr_blocks = ["10.30.0.0/16"]
  }

  egress {
    protocol    = "-1"
    from_port   = 0
    to_port     = 0
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_iam_role_policy" "payments" {
  name = "payments-api"
  role = "payments-api-task"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "ReadReceipts"
        Effect   = "Allow"
        Action   = ["s3:GetObject"]
        Resource = "arn:aws:s3:::payments-receipts/*"
      },
      {
        Sid      = "SendEvents"
        Effect   = "Allow"
        Action   = ["sqs:SendMessage"]
        Resource = aws_sqs_queue.events.arn
      },
    ]
  })
}

resource "aws_ecs_service" "payments" {
  name                   = "payments-api"
  cluster                = "production"
  launch_type            = "FARGATE"
  desired_count          = 3
  enable_execute_command = false
  task_definition        = "arn:aws:ecs:eu-central-1:123456789012:task-definition/payments-api:87"

  network_configuration {
    subnets         = local.subnets
    security_groups = [aws_security_group.payments.id]
  }

  # The autoscaler owns the count.
  lifecycle {
    ignore_changes = [desired_count]
  }
}

resource "aws_sqs_queue" "events" {
  name                       = "payments-events"
  visibility_timeout_seconds = 120
  message_retention_seconds  = 345600
}

resource "aws_cloudwatch_log_group" "payments" {
  name              = "/payments/api"
  retention_in_days = 90
}

resource "aws_cloudwatch_log_group" "audit" {
  name              = "/payments/audit"
  retention_in_days = 365

  # Compliance sets the retention from its own tooling.
  lifecycle {
    ignore_changes = [retention_in_days]
  }
}

resource "aws_ssm_parameter" "checkout_mode" {
  name  = "/payments/checkout-mode"
  type  = "String"
  value = "standard"
}

resource "aws_ssm_parameter" "webhook_url" {
  name  = "/payments/webhook-url"
  type  = "String"
  value = "https://hooks.orchard.example/payments"
}

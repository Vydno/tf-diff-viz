variable "name" { type = string }
variable "image" { type = string }
variable "port" { type = number }
variable "replicas" { type = number }
variable "vpc_id" { type = string }
variable "subnets" { type = list(string) }

resource "aws_ecr_repository" "this" {
  name                 = var.name
  image_tag_mutability = "IMMUTABLE"
}

resource "aws_cloudwatch_log_group" "this" {
  for_each = toset(["app", "proxy"])

  name              = "/commerce/${var.name}/${each.key}"
  retention_in_days = 30
}

resource "aws_security_group" "this" {
  name        = var.name
  description = "Traffic to ${var.name}"
  vpc_id      = var.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "service" {
  security_group_id = aws_security_group.this.id
  cidr_ipv4         = "10.60.0.0/16"
  ip_protocol       = "tcp"
  from_port         = var.port
  to_port           = var.port
}

resource "aws_iam_role" "task" {
  name = "${var.name}-task"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "task" {
  name = "task"
  role = aws_iam_role.task.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:SendMessage"]
      Resource = aws_sqs_queue.this.arn
    }]
  })
}

resource "aws_sqs_queue" "this" {
  name = var.name
}

resource "aws_sqs_queue" "dead_letter" {
  name                      = "${var.name}-dead-letter"
  message_retention_seconds = 1209600
}

resource "aws_ssm_parameter" "this" {
  for_each = {
    log-level = "info"
    timeout   = "15s"
  }

  name  = "/commerce/${var.name}/${each.key}"
  type  = "String"
  value = each.value
}

resource "aws_ecs_task_definition" "this" {
  family                   = var.name
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name         = var.name
    image        = var.image
    essential    = true
    portMappings = [{ containerPort = var.port, protocol = "tcp" }]
  }])
}

resource "aws_ecs_service" "this" {
  name            = var.name
  cluster         = "commerce"
  launch_type     = "FARGATE"
  desired_count   = var.replicas
  task_definition = aws_ecs_task_definition.this.arn

  network_configuration {
    subnets         = var.subnets
    security_groups = [aws_security_group.this.id]
  }
}

resource "aws_cloudwatch_metric_alarm" "this" {
  for_each = {
    CPUUtilization    = 80
    MemoryUtilization = 85
  }

  alarm_name          = "${var.name}-${each.key}"
  namespace           = "AWS/ECS"
  metric_name         = each.key
  statistic           = "Average"
  comparison_operator = "GreaterThanThreshold"
  threshold           = each.value
  period              = 300
  evaluation_periods  = 3

  dimensions = {
    ClusterName = "commerce"
    ServiceName = aws_ecs_service.this.name
  }
}

variable "name" { type = string }
variable "cidr" { type = string }
variable "zones" { type = list(string) }

variable "flow_log" {
  type    = bool
  default = false
}

resource "aws_vpc" "this" {
  cidr_block           = var.cidr
  enable_dns_hostnames = true

  tags = { Name = var.name }
}

resource "aws_subnet" "private" {
  for_each = { for i, zone in var.zones : zone => cidrsubnet(var.cidr, 4, i) }

  vpc_id                              = aws_vpc.this.id
  availability_zone                   = each.key
  cidr_block                          = each.value
  private_dns_hostname_type_on_launch = "resource-name"

  tags = {
    Name = "${var.name}-${each.key}"
    Tier = "private"
  }
}

# 2.0 dropped the shared default security group: each service brings its own.

resource "aws_cloudwatch_log_group" "flow_log" {
  count = var.flow_log ? 1 : 0

  name              = "/platform/${var.name}/flow-log"
  retention_in_days = 30
}

resource "aws_iam_role" "flow_log" {
  count = var.flow_log ? 1 : 0

  name = "${var.name}-flow-log"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "vpc-flow-logs.amazonaws.com" }
    }]
  })
}

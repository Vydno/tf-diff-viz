variable "name" { type = string }
variable "cidr" { type = string }
variable "zones" { type = list(string) }

resource "aws_vpc" "this" {
  cidr_block = var.cidr

  tags = { Name = var.name }
}

resource "aws_subnet" "private" {
  for_each = { for i, zone in var.zones : zone => cidrsubnet(var.cidr, 4, i) }

  vpc_id            = aws_vpc.this.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = { Name = "${var.name}-${each.key}" }
}

resource "aws_security_group" "default" {
  name        = "${var.name}-default"
  description = "Shared by everything in the VPC"
  vpc_id      = aws_vpc.this.id
}

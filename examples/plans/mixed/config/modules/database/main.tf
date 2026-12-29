variable "name" { type = string }
variable "allocated_storage" { type = number }
variable "instance_class" { type = string }
variable "read_replica" { type = bool }
variable "vpc_id" { type = string }
variable "subnet_ids" { type = list(string) }

variable "password" {
  type      = string
  sensitive = true
}

resource "aws_db_subnet_group" "this" {
  name       = var.name
  subnet_ids = var.subnet_ids
}

resource "aws_security_group" "database" {
  name        = "${var.name}-database"
  description = "PostgreSQL, from the services only"
  vpc_id      = var.vpc_id
}

resource "aws_db_parameter_group" "this" {
  name   = "${var.name}-postgres16"
  family = "postgres16"

  parameter {
    name  = "log_min_duration_statement"
    value = "500"
  }
}

resource "aws_db_instance" "primary" {
  identifier              = var.name
  engine                  = "postgres"
  engine_version          = "16.6"
  instance_class          = var.instance_class
  allocated_storage       = var.allocated_storage
  storage_encrypted       = true
  username                = "orchard"
  password                = var.password
  db_subnet_group_name    = aws_db_subnet_group.this.name
  parameter_group_name    = aws_db_parameter_group.this.name
  vpc_security_group_ids  = [aws_security_group.database.id]
  backup_retention_period = 14
  deletion_protection     = true
  skip_final_snapshot     = true
}

resource "aws_db_instance" "replica" {
  count = var.read_replica ? 1 : 0

  identifier             = "${var.name}-replica"
  replicate_source_db    = aws_db_instance.primary.identifier
  instance_class         = var.instance_class
  storage_encrypted      = true
  parameter_group_name   = aws_db_parameter_group.this.name
  vpc_security_group_ids = [aws_security_group.database.id]
  skip_final_snapshot    = true
}

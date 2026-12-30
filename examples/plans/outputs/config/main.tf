variable "warehouse_password" {
  type      = string
  sensitive = true
  default   = "not-a-real-secret-rotated"
}

locals {
  datasets = {
    clickstream = { retention_days = 30, owner = "web" }
    inventory   = { retention_days = 365, owner = "supply" }
    orders      = { retention_days = 730, owner = "finance" }
    shipments   = { retention_days = 365, owner = "supply" }
  }
}

resource "aws_s3_bucket" "dataset" {
  for_each = local.datasets

  bucket = "orchard-data-${each.key}"

  tags = { Owner = each.value.owner }
}

resource "aws_sqs_queue" "ingest" {
  for_each = local.datasets

  name = "data-ingest-${each.key}"
}

resource "aws_db_instance" "warehouse" {
  identifier          = "data-warehouse"
  engine              = "postgres"
  engine_version      = "16.6"
  instance_class      = "db.r7g.xlarge"
  allocated_storage   = 500
  storage_encrypted   = true
  username            = "warehouse"
  password            = var.warehouse_password
  skip_final_snapshot = true
}

resource "aws_ecs_cluster" "jobs" {
  name = "data-jobs"
}

resource "aws_sns_topic" "quality" {
  name = "data-quality"
}

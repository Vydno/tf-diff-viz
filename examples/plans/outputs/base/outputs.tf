output "dataset_buckets" {
  description = "Bucket of each dataset; one is new, so its ARN is not known yet."
  value       = { for name, bucket in aws_s3_bucket.dataset : name => { arn = bucket.arn, bucket = bucket.bucket } }
}

output "ingest_queue_urls" {
  value = { for name, queue in aws_sqs_queue.ingest : name => queue.url }
}

output "warehouse_endpoint" {
  value = aws_db_instance.warehouse.endpoint
}

output "warehouse_url" {
  value     = "postgres://warehouse:${var.warehouse_password}@${aws_db_instance.warehouse.endpoint}/analytics"
  sensitive = true
}

output "warehouse_reader_password" {
  value     = "not-a-real-secret-for-readers"
  sensitive = true
}

output "jobs_cluster_arn" {
  value = aws_ecs_cluster.jobs.arn
}

output "allowed_cidrs" {
  value = ["10.40.0.0/16", "198.51.100.0/24"]
}

output "platform_settings" {
  description = "Read by the services' own roots."
  value = {
    region    = "eu-central-1"
    log_level = "info"
    datasets  = local.datasets
    schedule = {
      compaction = "cron(0 3 * * ? *)"
      export     = "cron(0 6 * * ? *)"
    }
    features = {
      late_arrivals  = true
      schema_checks  = false
      sampled_traces = false
    }
  }
}

output "schema_version" {
  value = 13
}

output "legacy_ftp_host" {
  value = "ftp.orchard.example"
}

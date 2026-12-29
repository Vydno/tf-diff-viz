terraform {
  required_providers {
    datadog = {
      source = "datadog/datadog"
    }
  }
}

variable "service" { type = string }
variable "notify" { type = string }

module "latency" {
  source  = "registry.example.com/platform/monitor/datadog"
  version = "~> 0.8"

  name   = "${var.service}: p95 latency is high"
  query  = "avg(last_10m):p95:trace.http.request.duration{service:${var.service},env:production} > 0.8"
  notify = var.notify
}

module "errors" {
  source  = "registry.example.com/platform/monitor/datadog"
  version = "~> 0.8"

  name   = "${var.service}: error rate is high"
  query  = "sum(last_5m):sum:trace.http.request.errors{service:${var.service},env:production}.as_count() > 50"
  notify = var.notify
}

module "certificate" {
  source  = "registry.example.com/platform/monitor/datadog"
  version = "~> 0.8"

  name   = "${var.service}: certificate expires soon"
  query  = "min(last_1h):min:tls.days_left{service:${var.service},env:production} < 14"
  notify = var.notify
}

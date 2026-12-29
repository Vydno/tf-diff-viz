terraform {
  required_providers {
    datadog = {
      source = "datadog/datadog"
    }
  }
}

variable "name" { type = string }
variable "query" { type = string }
variable "notify" { type = string }

resource "datadog_monitor" "this" {
  name                = var.name
  type                = "metric alert"
  query               = var.query
  message             = var.notify
  require_full_window = false
  tags                = ["env:production", "team:platform"]
}

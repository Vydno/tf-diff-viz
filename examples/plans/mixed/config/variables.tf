variable "api_image" {
  type    = string
  default = "123456789012.dkr.ecr.eu-central-1.amazonaws.com/orchard-api:2.15.0"
}

variable "worker_image" {
  type    = string
  default = "123456789012.dkr.ecr.eu-central-1.amazonaws.com/orchard-worker:2.9.3"
}

# A stand-in: a real root would take this from a secret store.
variable "db_password" {
  type      = string
  sensitive = true
  default   = "not-a-real-secret-rotated"
}

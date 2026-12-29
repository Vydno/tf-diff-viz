provider "aws" {
  region = "eu-central-1"

  default_tags {
    tags = {
      Environment = "production"
      ManagedBy   = "terraform"
      Team        = "commerce-platform"
      CostCenter  = "cc-4120"
    }
  }
}

provider "aws" {
  region = "eu-central-1"

  default_tags {
    tags = {
      Environment = "production"
      ManagedBy   = "terraform"
      Team        = "storefront"
      CostCenter  = "cc-4120"
    }
  }
}

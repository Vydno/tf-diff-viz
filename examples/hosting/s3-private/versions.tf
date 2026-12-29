terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }

  # Add your own backend here.
}

# Credentials come from the environment, as usual for the AWS provider.
provider "aws" {
  region = var.region
}

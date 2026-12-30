terraform {
  required_version = ">= 1.5"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }

  # The state holds the upload token. Add a backend here that is encrypted and
  # that only the people who may read every report can open.
}

# Reads CLOUDFLARE_API_TOKEN from the environment. See README.md for the
# permissions it needs.
provider "cloudflare" {}

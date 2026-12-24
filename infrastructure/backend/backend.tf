terraform {
  backend "s3" {
    bucket  = "ak-portal-tfstate-324673386079"
    key     = "backend/terraform.tfstate"
    region  = "ap-southeast-2"
    encrypt = true
  }
}

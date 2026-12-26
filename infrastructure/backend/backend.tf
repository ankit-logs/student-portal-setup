terraform {
  backend "s3" {
    bucket  = "cdec-alpha-terraform-state-pb060"
    key     = "backend/terraform.tfstate"
    region  = "ap-southeast-2"
    encrypt = true
  }
}

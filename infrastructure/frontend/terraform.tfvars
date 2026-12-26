# Copy to terraform.tfvars. Do not commit terraform.tfvars.

aws_region  = "ap-southeast-2"
environment = "dev"
application = "cdec-alpha-terraform-state-pb060"

acm_certificate_arn = "arn:aws:acm:us-east-1:324673386079:certificate/4a721653-c68d-4da8-a90c-ffe4f8ab8582"

# Use a domain you own — example.com is reserved by AWS and will fail
dns_zone_name   = "cloudpilot.sbs"
dns_record_name = "www.cloudpilot.sbs"

# Image repository and the load balancer's HTTPS certificate
resource "aws_ecr_repository" "portal" {
  name         = "ak/portal"
  force_delete = true
}

data "aws_route53_zone" "this" { name = "cloudpilot.sbs" }

resource "aws_acm_certificate" "origin" {
  domain_name       = var.ingress_host
  validation_method = "DNS"
}

resource "aws_route53_record" "origin_validation" {
  for_each = { for o in aws_acm_certificate.origin.domain_validation_options : o.domain_name => o }

  zone_id         = data.aws_route53_zone.this.zone_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 60
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "origin" {
  certificate_arn         = aws_acm_certificate.origin.arn
  validation_record_fqdns = [for r in aws_route53_record.origin_validation : r.fqdn]
}

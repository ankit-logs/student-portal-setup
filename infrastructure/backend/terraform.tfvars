aws_region   = "ap-southeast-2"
environment  = "dev"
project_name = "ak-portal"
cluster_name = "ak-portal-eks"

vpc_cidr             = "10.0.0.0/16"
public_subnet_cidrs  = ["10.0.1.0/24", "10.0.2.0/24"]
private_subnet_cidrs = ["10.0.10.0/24", "10.0.20.0/24"]
availability_zones   = ["ap-southeast-2a", "ap-southeast-2b"]
single_nat_gateway   = true

kubernetes_version  = "1.34"
node_instance_types = ["c7i-flex.large"]
desired_size        = 2
min_size            = 1
max_size            = 3

include_caller_as_cluster_admin = true

enable_alb_ingress = true
ingress_host       = "portal-origin.cloudpilot.sbs"
alb_name           = "ak-portal-alb"
ingress_paths = [
  { path = "/api/auth", service_name = "auth-service", service_port = 80 },
  { path = "/api/registration", service_name = "registration-service", service_port = 80 },
  { path = "/api/timetable", service_name = "timetable-service", service_port = 80 },
  { path = "/api/library", service_name = "library-service", service_port = 80 },
  { path = "/api/result", service_name = "result-service", service_port = 80 },
  { path = "/api/fee", service_name = "fee-service", service_port = 80 },
  { path = "/api/announcement", service_name = "announcement-service", service_port = 80 },
  { path = "/api/support", service_name = "support-service", service_port = 80 },
  { path = "/api/dashboard", service_name = "dashboard-service", service_port = 80 },
]

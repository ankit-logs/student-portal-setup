# AK Student Portal: build everything from zero

```
Browser -> CloudFront -+-> S3                        (application/frontend)
                       +-> ALB -> EKS /api -> Neon   (application/backend/*-service)
```
Region: Sydney (ap-southeast-2). Account: 324673386079. Skip any step whose resource still exists.

## Services
| Service | Path | Student can | Admin can |
| --- | --- | --- | --- |
| auth-service | /api/auth | sign up, log in, log out | log in, manage student accounts |
| registration-service | /api/registration | register for a course | view, edit, delete registrations |
| timetable-service | /api/timetable | see timetable | add, edit, delete classes |
| library-service | /api/library | see books, borrow, return | manage books and loans |
| result-service | /api/result | see own results | add, edit, delete results |
| fee-service | /api/fee | see own fees | add, edit, mark paid, delete |
| announcement-service | /api/announcement | read announcements | post, edit, delete |
| support-service | /api/support | send requests, read replies | reply, change status |
| dashboard-service | /api/dashboard | nothing | see totals |

All services share one Neon database and one login secret.
"My courses" on the student page comes from auth-service (`/api/auth?action=me`).

## 1. AWS access
Create an IAM user for Jenkins with an access key. For a learning account it needs broad rights
(VPC, EKS, IAM, EC2, ECR, S3, CloudFront, Route 53, ACM, ECS). Never put the key in Git.

## 2. Jenkins server (Ubuntu EC2, 2 vCPU / 4 GB or more)
Security group: 22 and 8080 from your IP only; 5000 from the VPC where the ECS agents run.
```
sudo apt update && sudo apt install -y openjdk-21-jdk docker.io unzip git
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key | sudo tee /usr/share/keyrings/jenkins-keyring.asc >/dev/null
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list
sudo apt update && sudo apt install -y jenkins
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip && unzip -q awscliv2.zip && sudo ./aws/install
sudo usermod -aG docker jenkins && sudo systemctl restart jenkins
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```
In Jenkins: install the suggested plugins plus **AWS Credentials** and **Amazon ECS**.
Manage Jenkins > Nodes > Built-In Node > Configure > add the label `master`.

## 3. ECS agent `ecs2`
Build the agent image on the Jenkins server (from `jenkins-agent/`):
```
aws configure
aws ecr create-repository --repository-name jenkins-agent --region ap-southeast-2
R=324673386079.dkr.ecr.ap-southeast-2.amazonaws.com
sudo docker build -t $R/jenkins-agent:latest .
aws ecr get-login-password --region ap-southeast-2 | sudo docker login -u AWS --password-stdin $R
sudo docker push $R/jenkins-agent:latest
```
Then follow your ECS agent guide: cluster, `ecsTaskExecutionRole`, log group, security group,
inbound agent port 5000, and an ECS cloud with a template labelled `ecs2` using the image above.
Use region ap-southeast-2 everywhere. Test it with a job that runs `node -v` on `ecs2`.

## 4. Domain
```
aws route53 list-hosted-zones-by-name --dns-name cloudpilot.sbs
```
If there is no `cloudpilot.sbs` zone: create a public hosted zone, then set its 4 name servers at Hostinger.
Continue once `nslookup -type=ns cloudpilot.sbs` shows the AWS name servers.

## 5. Terraform state bucket
```
aws s3api create-bucket --bucket ak-portal-tfstate-324673386079 --region ap-southeast-2 \
  --create-bucket-configuration LocationConstraint=ap-southeast-2
aws s3api put-bucket-versioning --bucket ak-portal-tfstate-324673386079 --versioning-configuration Status=Enabled
```

## 6. Code and database
- Push this folder to GitHub as `ankit-logs/ak-student-portal` (edit the Jenkinsfiles if different).
- Create a Neon project and copy its connection string.

## 7. Jenkins credentials (Manage Jenkins > Credentials > Global)
| ID | Kind | Value |
| --- | --- | --- |
| `aws-frontend-terraform` | AWS Credentials | the key from step 1 |
| `ak-database-url` | Secret text | Neon connection string |
| `ak-admin-email` | Secret text | your admin email |
| `ak-admin-password` | Secret text | 10+ characters |
| `ak-session-secret` | Secret text | output of `openssl rand -hex 32` |

## 8. Pipelines (New Item > Pipeline > Pipeline script from SCM)
| Order | Job name | Script Path |
| --- | --- | --- |
| 1 | portal-backend-infra | `infrastructure/backend/Jenkinsfile` |
| 2 | portal-backend-ms | `application/backend/Jenkinsfile` |
| 3 | portal-frontend-infra | `infrastructure/frontend/Jenkinsfile` |
| 4 | portal-frontend-application | `application/frontend/Jenkinsfile` |

- Job 1 takes about 20 minutes. Review each plan, then click Apply.
- Job 2: keep `SERVICE=all` the first time; the load balancer needs all 9 services. Later pick one to redeploy it.
- Before job 3, EC2 > Load Balancers must show `ak-portal-alb` as Active.
- Job 4: enter `s3_bucket` and `distribution_id` from the end of job 3's log.

## 9. Check
`https://portal.cloudpilot.sbs/api/auth/health` should show `{"status":"ok"}`. Then sign up and register.

## Cost and removal
EKS, the NAT gateway, 2 worker nodes, the load balancer and the Jenkins server bill while they exist.
To remove: run job 3 with ACTION=delete, then `kubectl delete deploy --all -n default`, then job 1 with ACTION=delete.

## Run on your laptop
In `application/backend`: copy `.env.example` to `.env.local`, fill it in, `npm install && npm start`.
In `application/frontend`: `npm install && npm run dev`.

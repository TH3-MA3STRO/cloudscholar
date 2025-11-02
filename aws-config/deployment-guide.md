# CloudScholar AWS Deployment Guide

This guide walks you through deploying CloudScholar on AWS using only the AWS Console. No CLI, CDK, or Terraform required.

## Prerequisites

- AWS Account with appropriate permissions
- Basic understanding of AWS services (VPC, EC2, S3, DynamoDB, IAM)
- SSH key pair for EC2 access

## Architecture Overview

```
Internet → ALB → EC2 (VPC) → S3 + DynamoDB
```

- **Frontend**: React app served from EC2
- **Backend**: Node.js API on EC2 
- **Database**: DynamoDB tables
- **Storage**: S3 bucket
- **Load Balancer**: Application Load Balancer
- **Network**: VPC with public/private subnets

## Step-by-Step Deployment

### Phase 1: Network Infrastructure (VPC)

#### 1.1 Create VPC
1. Navigate to **VPC Console** → **Create VPC**
2. **VPC Settings**:
   - Name: `cloudscholar-vpc`
   - IPv4 CIDR: `10.0.0.0/16`
   - IPv6 CIDR: No IPv6 CIDR block
   - Tenancy: Default
3. **Tags**:
   - Application: CloudScholar
   - Environment: Production
4. Click **Create VPC**

#### 1.2 Create Subnets
Create 4 subnets (2 public, 2 private) across 2 AZs:

**Public Subnet 1**:
- Name: `cloudscholar-public-1a`
- VPC: cloudscholar-vpc
- AZ: us-east-1a
- IPv4 CIDR: `10.0.1.0/24`

**Public Subnet 2**:
- Name: `cloudscholar-public-1b`
- VPC: cloudscholar-vpc
- AZ: us-east-1b
- IPv4 CIDR: `10.0.2.0/24`

**Private Subnet 1**:
- Name: `cloudscholar-private-1a`
- VPC: cloudscholar-vpc
- AZ: us-east-1a
- IPv4 CIDR: `10.0.11.0/24`

**Private Subnet 2**:
- Name: `cloudscholar-private-1b`
- VPC: cloudscholar-vpc
- AZ: us-east-1b
- IPv4 CIDR: `10.0.12.0/24`

#### 1.3 Create Internet Gateway
1. **VPC Console** → **Internet Gateways** → **Create Internet Gateway**
2. Name: `cloudscholar-igw`
3. **Attach to VPC**: cloudscholar-vpc

#### 1.4 Create NAT Gateways
Create NAT Gateway in each public subnet:

**NAT Gateway 1**:
- Name: `cloudscholar-nat-1a`
- Subnet: cloudscholar-public-1a
- Connectivity: Public
- Allocate Elastic IP

**NAT Gateway 2**:
- Name: `cloudscholar-nat-1b`
- Subnet: cloudscholar-public-1b
- Connectivity: Public
- Allocate Elastic IP

#### 1.5 Configure Route Tables
**Public Route Table**:
1. Create route table: `cloudscholar-public-rt`
2. Associate with public subnets
3. Add route: `0.0.0.0/0` → Internet Gateway

**Private Route Tables**:
1. Create: `cloudscholar-private-rt-1a`
   - Associate with private subnet 1a
   - Add route: `0.0.0.0/0` → NAT Gateway 1a

2. Create: `cloudscholar-private-rt-1b`
   - Associate with private subnet 1b
   - Add route: `0.0.0.0/0` → NAT Gateway 1b

### Phase 2: Storage Layer (S3)

#### 2.1 Create S3 Bucket
1. **S3 Console** → **Create bucket**
2. **Bucket Configuration**:
   - Name: `cloudscholar-docs-prod-RANDOM` (must be globally unique)
   - Region: us-east-1
   - Object Ownership: ACLs disabled
   - Block Public Access: Keep all checked ✅
   - Bucket Versioning: Enable
   - Default encryption: SSE-S3
3. **Tags**:
   - Application: CloudScholar
   - Environment: Production
   - Purpose: DocumentStorage

#### 2.2 Configure Bucket Policy
1. Go to bucket → **Permissions** → **Bucket Policy**
2. Use policy from `aws-config/s3-bucket-config.json`
3. Replace `ACCOUNT-ID` with your AWS account ID
4. Replace `CloudScholarEC2Role` with actual role name (created later)

#### 2.3 Configure CORS
1. **Permissions** → **CORS**
2. Add configuration from `s3-bucket-config.json`
3. Update `AllowedOrigins` with your actual domains

### Phase 3: Database Layer (DynamoDB)

#### 3.1 Create CloudScholarDocuments Table
1. **DynamoDB Console** → **Create table**
2. **Table Configuration**:
   - Table name: `CloudScholarDocuments`
   - Partition key: `documentId` (String)
   - Sort key: (leave empty)
   - Billing mode: On-demand
3. **Settings**:
   - Encryption: AWS owned CMK
   - Point-in-time recovery: Enable
4. **Tags**:
   - Application: CloudScholar
   - Purpose: DocumentMetadata

#### 3.2 Create Global Secondary Index
1. After table creation → **Indexes** → **Create global secondary index**
2. **Index Configuration**:
   - Index name: `UploaderIndex`
   - Partition key: `uploader` (String)
   - Sort key: `uploadedAt` (String)
   - Projected attributes: All attributes

#### 3.3 Create CloudScholarUsers Table
1. **DynamoDB Console** → **Create table**
2. **Table Configuration**:
   - Table name: `CloudScholarUsers`
   - Partition key: `username` (String)
   - Sort key: (leave empty)
   - Billing mode: On-demand
3. **Settings**: Same as Documents table

#### 3.4 Populate Users Table
1. Go to CloudScholarUsers table → **Explore table items**
2. **Create items** (one by one):

**Admin User**:
```json
{
  "username": "admin",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMye1j8t6RpfD7yI2RQHH3K5sKPFe/cRGPG",
  "role": "admin",
  "active": true,
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Researcher User**:
```json
{
  "username": "r1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMye4Vj8t6RpfD7yI2RQHH3K5sKPFe/cRGPG",
  "role": "researcher",
  "active": true,
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Viewer User**:
```json
{
  "username": "v1",
  "password": "$2a$10$N9qo8uLOickgx2ZMRZoMye8Zj8t6RpfD7yI2RQHH3K5sKPFe/cRGPG",
  "role": "viewer",
  "active": true,
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

### Phase 4: Security Layer (IAM)

#### 4.1 Create IAM Role for EC2
1. **IAM Console** → **Roles** → **Create role**
2. **Trusted entity**: AWS service → EC2
3. **Permissions**: Create custom policy using `aws-config/iam-policy-ec2.json`
4. **Role name**: `CloudScholarEC2Role`
5. **Tags**:
   - Application: CloudScholar
   - Purpose: EC2InstanceRole

#### 4.2 Create Instance Profile
1. The instance profile is created automatically with the role
2. Note the role ARN for S3 bucket policy

#### 4.3 Create Security Groups

**ALB Security Group** (`cloudscholar-alb-sg`):
- Inbound Rules:
  - HTTP (80): 0.0.0.0/0
  - HTTPS (443): 0.0.0.0/0
- Outbound Rules: All traffic

**EC2 Security Group** (`cloudscholar-ec2-sg`):
- Inbound Rules:
  - HTTP (3000): ALB Security Group
  - SSH (22): Your IP address
- Outbound Rules: All traffic

### Phase 5: Compute Layer (EC2)

#### 5.1 Create Launch Template
1. **EC2 Console** → **Launch Templates** → **Create launch template**
2. **Template Configuration**:
   - Name: `cloudscholar-template`
   - AMI: Amazon Linux 2023 (latest)
   - Instance type: t3.medium
   - Key pair: Select your existing key pair
   - VPC: cloudscholar-vpc
   - Security groups: cloudscholar-ec2-sg
   - IAM instance profile: CloudScholarEC2Role

3. **User Data Script**:
```bash
#!/bin/bash
yum update -y
yum install -y git docker

# Install Node.js 20
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
yum install -y nodejs

# Create application directory
mkdir -p /opt/cloudscholar
cd /opt/cloudscholar

# Clone or download application code
# (You'll need to upload the code or use git)

# Create environment file
cat > /opt/cloudscholar/.env << 'EOF'
NODE_ENV=production
PORT=3000
AWS_REGION=us-east-1
S3_BUCKET=cloudscholar-docs-prod-RANDOM
DDB_TABLE=CloudScholarDocuments
DDB_USERS_TABLE=CloudScholarUsers
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
FRONTEND_URL=http://your-alb-dns-name
EOF

# Install dependencies and start application
# npm install
# npm run build (for frontend)
# npm start (for backend)

# Set up as systemd service
cat > /etc/systemd/system/cloudscholar.service << 'EOF'
[Unit]
Description=CloudScholar Application
After=network.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/opt/cloudscholar
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

systemctl enable cloudscholar
systemctl start cloudscholar
```

#### 5.2 Launch EC2 Instances
1. Use launch template to create instances in private subnets
2. Deploy to both AZs for high availability
3. **Instance Configuration**:
   - Subnet: cloudscholar-private-1a (first instance)
   - Subnet: cloudscholar-private-1b (second instance)

### Phase 6: Load Balancer (ALB)

#### 6.1 Create Target Group
1. **EC2 Console** → **Target Groups** → **Create target group**
2. **Configuration**:
   - Type: Instances
   - Name: `cloudscholar-targets`
   - Protocol: HTTP
   - Port: 3000
   - VPC: cloudscholar-vpc
   - Health check path: `/api/health`
   - Health check interval: 30 seconds

#### 6.2 Register Targets
1. Add your EC2 instances to the target group
2. Ensure they pass health checks

#### 6.3 Create Application Load Balancer
1. **EC2 Console** → **Load Balancers** → **Create load balancer**
2. **Configuration**:
   - Type: Application Load Balancer
   - Name: `cloudscholar-alb`
   - Scheme: Internet-facing
   - IP address type: IPv4
   - VPC: cloudscholar-vpc
   - Subnets: Both public subnets
   - Security group: cloudscholar-alb-sg

#### 6.4 Configure Listeners
1. **HTTP Listener (Port 80)**:
   - Default action: Forward to cloudscholar-targets
2. **HTTPS Listener (Port 443)** (optional):
   - SSL certificate: Request or import certificate
   - Default action: Forward to cloudscholar-targets

### Phase 7: Application Deployment

#### 7.1 Upload Application Code
1. **Option A**: Use git to clone repository on EC2
2. **Option B**: Create AMI with pre-installed application
3. **Option C**: Use S3 to store and download application bundle

#### 7.2 Configure Environment Variables
Update `/opt/cloudscholar/.env` on each EC2 instance:
```bash
NODE_ENV=production
PORT=3000
AWS_REGION=us-east-1
S3_BUCKET=your-actual-bucket-name
DDB_TABLE=CloudScholarDocuments
DDB_USERS_TABLE=CloudScholarUsers
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
FRONTEND_URL=http://your-alb-dns-name
```

#### 7.3 Install Dependencies
```bash
cd /opt/cloudscholar/backend
npm install

cd /opt/cloudscholar/frontend
npm install
npm run build
```

#### 7.4 Start Services
```bash
sudo systemctl start cloudscholar
sudo systemctl enable cloudscholar
```

### Phase 8: Monitoring & Logging

#### 8.1 CloudWatch Logs
1. **CloudWatch Console** → **Log groups** → **Create log group**
2. Create: `/aws/ec2/cloudscholar`
3. Configure log retention: 30 days

#### 8.2 CloudWatch Metrics
1. Enable detailed monitoring on EC2 instances
2. Create custom dashboards for application metrics
3. Set up alarms for:
   - High CPU usage
   - High memory usage
   - Application errors
   - Health check failures

#### 8.3 CloudTrail
1. **CloudTrail Console** → **Create trail**
2. **Configuration**:
   - Name: `cloudscholar-trail`
   - S3 bucket: Create new bucket for logs
   - Include global services: Yes
   - Enable log file validation: Yes

### Phase 9: Security Hardening

#### 9.1 Update S3 Bucket Policy
1. Replace placeholder values in bucket policy
2. Ensure least privilege access
3. Enable MFA delete (optional)

#### 9.2 Security Group Rules
1. Review and tighten security group rules
2. Remove unnecessary access
3. Use principle of least privilege

#### 9.3 SSL/TLS Configuration
1. Request SSL certificate via ACM
2. Configure HTTPS listeners on ALB
3. Redirect HTTP to HTTPS

### Phase 10: Testing & Validation

#### 10.1 Health Checks
1. Verify ALB health checks pass
2. Test API endpoints:
   - `GET /api/health`
   - `POST /api/auth/login`
   - `GET /api/documents`

#### 10.2 Functional Testing
1. **Test Login**:
   - Admin: admin / Admin@123
   - Researcher: r1 / Researcher@123
   - Viewer: v1 / Viewer@123

2. **Test Upload** (admin/researcher):
   - Upload PDF file
   - Verify S3 storage
   - Check DynamoDB record

3. **Test Download** (all roles):
   - Download existing documents
   - Verify pre-signed URLs work

4. **Test Delete** (admin only):
   - Delete document
   - Verify removal from S3 and DynamoDB

#### 10.3 Performance Testing
1. Test with multiple concurrent users
2. Verify auto-scaling (if configured)
3. Monitor response times
4. Check error rates

## Post-Deployment Configuration

### Domain and SSL
1. **Route 53**: Configure custom domain
2. **ACM**: Request SSL certificate
3. **ALB**: Update listeners for HTTPS

### Backup Strategy
1. **DynamoDB**: Enable point-in-time recovery
2. **S3**: Configure cross-region replication
3. **EC2**: Create AMI snapshots

### Monitoring Dashboards
1. Create CloudWatch dashboard
2. Monitor key metrics:
   - Request count
   - Response time
   - Error rate
   - Resource utilization

### Cost Optimization
1. **EC2**: Use Reserved Instances for production
2. **S3**: Configure lifecycle policies
3. **DynamoDB**: Monitor capacity and optimize
4. **CloudWatch**: Set up billing alarms

## Troubleshooting

### Common Issues

**Application Won't Start**:
1. Check EC2 instance logs: `sudo journalctl -u cloudscholar`
2. Verify environment variables
3. Check IAM permissions
4. Ensure security groups allow traffic

**Database Connection Issues**:
1. Verify DynamoDB table names
2. Check IAM policy for DynamoDB access
3. Verify AWS region configuration

**S3 Upload Failures**:
1. Check bucket permissions
2. Verify IAM role has S3 access
3. Check bucket policy
4. Verify CORS configuration

**Load Balancer Issues**:
1. Check target group health
2. Verify security group rules
3. Check application health endpoint
4. Review ALB logs

### Useful Commands

**Check Application Status**:
```bash
sudo systemctl status cloudscholar
sudo journalctl -u cloudscholar -f
```

**Test API Locally**:
```bash
curl http://localhost:3000/api/health
curl http://your-alb-dns/api/health
```

**Check AWS CLI Configuration**:
```bash
aws sts get-caller-identity
aws s3 ls s3://your-bucket-name
aws dynamodb list-tables
```

## Security Best Practices

1. **Principle of Least Privilege**: Grant minimum necessary permissions
2. **Network Segmentation**: Use private subnets for application servers
3. **Encryption**: Enable encryption at rest and in transit
4. **Access Logging**: Enable comprehensive logging
5. **Regular Updates**: Keep OS and dependencies updated
6. **Secrets Management**: Use AWS Secrets Manager for sensitive data
7. **MFA**: Enable MFA for AWS console access
8. **Backup**: Implement comprehensive backup strategy

## Cost Estimation

**Monthly Costs (us-east-1)**:
- EC2 (2x t3.medium): ~$60
- ALB: ~$20
- S3 (100GB): ~$3
- DynamoDB (on-demand): ~$10
- Data Transfer: ~$10
- **Total**: ~$103/month

**Note**: Costs vary based on usage patterns and region.

## Maintenance

### Regular Tasks
1. **Security Updates**: Apply OS and application updates
2. **Backup Verification**: Test restore procedures
3. **Performance Review**: Monitor and optimize performance
4. **Cost Review**: Analyze and optimize costs
5. **Security Audit**: Regular security assessments

### Monitoring Checklist
- [ ] Application health checks passing
- [ ] No application errors in logs
- [ ] Performance metrics within thresholds
- [ ] Security groups properly configured
- [ ] Backup jobs completing successfully
- [ ] SSL certificates not expiring soon

This completes the comprehensive deployment guide for CloudScholar on AWS.
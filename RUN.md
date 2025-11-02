# CloudScholar - Run Instructions

This document provides step-by-step instructions for running CloudScholar in different environments.

## Table of Contents

1. [Local Development](#local-development)
2. [Docker Development](#docker-development)
3. [AWS Deployment](#aws-deployment)
4. [Troubleshooting](#troubleshooting)

## Local Development

### Prerequisites

- Node.js 18+ installed
- AWS account (for real AWS services) or LocalStack (for local testing)
- Git

### Quick Start

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd cloudscholar
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd ../frontend
   npm install
   ```

4. **Configure environment variables**

   **Backend (.env)**:
   ```bash
   cd ../backend
   cp .env.example .env
   ```
   
   Edit `backend/.env`:
   ```bash
   NODE_ENV=development
   PORT=3000
   AWS_REGION=us-east-1
   S3_BUCKET=cloudscholar-docs-dev
   DDB_TABLE=CloudScholarDocuments
   DDB_USERS_TABLE=CloudScholarUsers
   JWT_SECRET=development-jwt-secret-key
   FRONTEND_URL=http://localhost:5173
   
   # For LocalStack (local AWS services)
   AWS_ENDPOINT_URL=http://localhost:4566
   AWS_ACCESS_KEY_ID=test
   AWS_SECRET_ACCESS_KEY=test
   ```

   **Frontend (.env)**:
   ```bash
   cd ../frontend
   cp .env.example .env
   ```
   
   Edit `frontend/.env`:
   ```bash
   VITE_API_BASE_URL=http://localhost:3000/api
   VITE_NODE_ENV=development
   ```

5. **Start the backend server**
   ```bash
   cd backend
   npm run dev
   ```
   
   Backend will be available at: http://localhost:3000

6. **Start the frontend (in a new terminal)**
   ```bash
   cd frontend
   npm run dev
   ```
   
   Frontend will be available at: http://localhost:5173

### Using LocalStack (Local AWS Services)

1. **Install LocalStack**
   ```bash
   pip install localstack
   ```

2. **Start LocalStack**
   ```bash
   localstack start
   ```

3. **Create local AWS resources**
   ```bash
   # Create S3 bucket
   aws --endpoint-url=http://localhost:4566 s3 mb s3://cloudscholar-docs-dev
   
   # Create DynamoDB tables
   aws --endpoint-url=http://localhost:4566 dynamodb create-table \
     --table-name CloudScholarDocuments \
     --attribute-definitions AttributeName=documentId,AttributeType=S \
     --key-schema AttributeName=documentId,KeyType=HASH \
     --billing-mode PAY_PER_REQUEST
   
   aws --endpoint-url=http://localhost:4566 dynamodb create-table \
     --table-name CloudScholarUsers \
     --attribute-definitions AttributeName=username,AttributeType=S \
     --key-schema AttributeName=username,KeyType=HASH \
     --billing-mode PAY_PER_REQUEST
   ```

## Docker Development

### Prerequisites

- Docker and Docker Compose installed

### Quick Start with Docker

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd cloudscholar
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Initialize AWS resources (first time only)**
   ```bash
   docker-compose --profile setup up aws-setup
   ```

4. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3000
   - LocalStack S3: http://localhost:4566
   - DynamoDB Local: http://localhost:8000

### Docker Commands

```bash
# Start all services in background
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Rebuild and start
docker-compose up --build

# Start with setup profile (creates AWS resources)
docker-compose --profile setup up

# Clean up everything (including volumes)
docker-compose down -v
```

### Docker Service URLs

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend | http://localhost:5173 | React application |
| Backend | http://localhost:3000 | Node.js API |
| LocalStack | http://localhost:4566 | Local S3 service |
| DynamoDB | http://localhost:8000 | Local DynamoDB |

## AWS Deployment

### Prerequisites

- AWS Account with appropriate permissions
- AWS CLI configured (optional, for CLI deployment)
- SSH key pair for EC2 access

### Console Deployment (Recommended)

Follow the detailed deployment guide in `aws-config/deployment-guide.md` for complete AWS Console deployment instructions.

### Quick AWS Deployment Checklist

1. **Create AWS Infrastructure**
   - [ ] VPC with public/private subnets
   - [ ] Internet Gateway and NAT Gateways
   - [ ] Security Groups for ALB and EC2

2. **Set up Storage and Database**
   - [ ] S3 bucket with proper policies
   - [ ] DynamoDB tables with sample data
   - [ ] IAM role for EC2 with S3/DynamoDB permissions

3. **Deploy Application**
   - [ ] Launch EC2 instances with IAM role
   - [ ] Upload and configure application code
   - [ ] Create Application Load Balancer
   - [ ] Configure target groups and health checks

4. **Configure Environment**
   
   **EC2 Environment Variables** (`/opt/cloudscholar/.env`):
   ```bash
   NODE_ENV=production
   PORT=3000
   AWS_REGION=us-east-1
   S3_BUCKET=your-actual-bucket-name
   DDB_TABLE=CloudScholarDocuments
   DDB_USERS_TABLE=CloudScholarUsers
   JWT_SECRET=your-super-secret-jwt-key-change-this
   FRONTEND_URL=http://your-alb-dns-name
   ```

### EC2 Application Setup

1. **Connect to EC2 instance**
   ```bash
   ssh -i your-key.pem ec2-user@your-ec2-ip
   ```

2. **Install Node.js**
   ```bash
   curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
   sudo yum install -y nodejs git
   ```

3. **Clone and setup application**
   ```bash
   sudo mkdir -p /opt/cloudscholar
   sudo chown ec2-user:ec2-user /opt/cloudscholar
   cd /opt/cloudscholar
   
   # Upload your code here (git clone, scp, etc.)
   git clone <your-repo-url> .
   
   # Install dependencies
   cd backend && npm install
   cd ../frontend && npm install && npm run build
   ```

4. **Create systemd service**
   ```bash
   sudo tee /etc/systemd/system/cloudscholar.service > /dev/null <<EOF
   [Unit]
   Description=CloudScholar Application
   After=network.target

   [Service]
   Type=simple
   User=ec2-user
   WorkingDirectory=/opt/cloudscholar/backend
   Environment=NODE_ENV=production
   EnvironmentFile=/opt/cloudscholar/.env
   ExecStart=/usr/bin/node server.js
   Restart=always
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   EOF
   ```

5. **Start the service**
   ```bash
   sudo systemctl enable cloudscholar
   sudo systemctl start cloudscholar
   sudo systemctl status cloudscholar
   ```

## Demo Login Credentials

Use these credentials to test the application:

| Role | Username | Password | Permissions |
|------|----------|----------|-------------|
| Admin | `admin` | `Admin@123` | Full access - view, upload, delete any document |
| Researcher | `r1` | `Researcher@123` | Upload documents, view own uploads |
| Viewer | `v1` | `Viewer@123` | View and download all documents |

## Health Checks

### API Health Check
```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{
  "status": "ok",
  "time": "2024-01-01T00:00:00.000Z",
  "service": "CloudScholar API",
  "version": "1.0.0"
}
```

### Detailed Health Check
```bash
curl http://localhost:3000/api/health/detailed
```

## Troubleshooting

### Common Issues

#### Application Won't Start

**Symptoms**: Server doesn't start or crashes immediately

**Solutions**:
1. Check environment variables are set correctly
2. Verify Node.js version (requires 18+)
3. Check logs: `docker-compose logs backend` or `journalctl -u cloudscholar`
4. Ensure ports are not in use: `lsof -i :3000`

#### Database Connection Issues

**Symptoms**: "Table not found" or connection errors

**Solutions**:
1. Verify DynamoDB tables exist
2. Check AWS credentials and region
3. For local development, ensure LocalStack is running
4. Check IAM permissions for DynamoDB access

#### S3 Upload Failures

**Symptoms**: File uploads fail with permission errors

**Solutions**:
1. Verify S3 bucket exists and is accessible
2. Check IAM permissions for S3 access
3. Verify CORS configuration on S3 bucket
4. Check bucket policy allows EC2 role access

#### Frontend Build Issues

**Symptoms**: npm run build fails or blank page

**Solutions**:
1. Clear node_modules and reinstall: `rm -rf node_modules && npm install`
2. Check for JavaScript errors in browser console
3. Verify API base URL in frontend .env
4. Ensure backend is running and accessible

### Log Files

#### Docker Development
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

#### AWS Production
```bash
# Application logs
sudo journalctl -u cloudscholar -f

# System logs
sudo tail -f /var/log/messages

# Nginx logs (if using nginx)
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Performance Monitoring

#### Check Resource Usage
```bash
# CPU and Memory
htop

# Disk usage
df -h

# Network connections
netstat -tulpn
```

#### AWS CloudWatch
- Monitor EC2 instance metrics
- Check application logs in CloudWatch Logs
- Set up alarms for high CPU/memory usage

### Common Environment Variables Issues

Make sure these are set correctly:

| Variable | Backend | Frontend | Description |
|----------|---------|----------|-------------|
| `NODE_ENV` | ✅ | ✅ | Should be 'development' or 'production' |
| `AWS_REGION` | ✅ | ❌ | AWS region for services |
| `S3_BUCKET` | ✅ | ❌ | S3 bucket name (must be unique) |
| `DDB_TABLE` | ✅ | ❌ | DynamoDB table name |
| `JWT_SECRET` | ✅ | ❌ | Secret key for JWT tokens |
| `VITE_API_BASE_URL` | ❌ | ✅ | Backend API URL |

### Getting Help

1. **Check the logs first** - Most issues are revealed in application logs
2. **Verify AWS resources** - Ensure all AWS services are properly configured
3. **Test connectivity** - Use curl to test API endpoints
4. **Review IAM permissions** - Many AWS issues are permission-related
5. **Check security groups** - Ensure proper network access

### Useful Commands

```bash
# Test API connectivity
curl -v http://localhost:3000/api/health

# Test authentication
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@123"}'

# Check file uploads work
curl -X POST http://localhost:3000/api/documents \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@test.pdf" \
  -F "title=Test Document" \
  -F "description=Test Description" \
  -F "author=Test Author"

# List DynamoDB tables (AWS CLI)
aws dynamodb list-tables

# List S3 buckets (AWS CLI)
aws s3 ls

# Check EC2 instance metadata (from EC2)
curl http://169.254.169.254/latest/meta-data/iam/security-credentials/
```

---

For more detailed information, refer to:
- `aws-config/deployment-guide.md` - Comprehensive AWS deployment guide
- `README.md` - Project overview and architecture
- Individual service documentation in respective directories
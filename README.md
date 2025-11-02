# CloudScholar

AWS-ready fullstack research document repository with role-based access control.

## Overview

CloudScholar is a production-ready web application that enables researchers to upload, manage, and share PDF documents in a secure cloud environment. Built specifically for AWS deployment, it leverages EC2, S3, DynamoDB, and IAM for a scalable, secure solution.

### Key Features

- **Secure Document Storage**: PDF uploads stored in S3 with metadata in DynamoDB
- **Role-Based Access Control**: Three user roles with different permissions
  - **Admin**: Full access - view, upload, and delete any document
  - **Researcher**: Can upload documents and view their own uploads
  - **Viewer**: Read-only access to all documents
- **Modern Web Interface**: Clean React frontend with responsive design
- **RESTful API**: Node.js/Express backend with JWT authentication
- **AWS Native**: Uses IAM roles, no hardcoded credentials
- **Production Ready**: Includes monitoring, logging, and security best practices

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React App     │    │   Node.js API   │    │   AWS Services  │
│   (Frontend)    │────│   (Backend)     │────│                 │
│                 │    │                 │    │ ┌─────────────┐ │
│ • Login Page    │    │ • Authentication│    │ │ S3 Bucket   │ │
│ • Dashboard     │    │ • File Upload   │    │ │ (Documents) │ │
│ • Upload Form   │    │ • Role-based    │    │ └─────────────┘ │
│ • Documents     │    │   Access        │    │                 │
│   Table         │    │ • Pre-signed    │    │ ┌─────────────┐ │
│                 │    │   URLs          │    │ │ DynamoDB    │ │
└─────────────────┘    └─────────────────┘    │ │ Tables      │ │
                                              │ └─────────────┘ │
                                              └─────────────────┘
```

## Technology Stack

### Backend
- **Runtime**: Node.js 20
- **Framework**: Express.js
- **Authentication**: JWT (JSON Web Tokens)
- **File Upload**: Multer
- **AWS SDK**: v3 (S3, DynamoDB)
- **Security**: Helmet, CORS, Rate Limiting

### Frontend
- **Framework**: React 18
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **HTTP Client**: Axios with interceptors
- **Notifications**: React Hot Toast

### AWS Services
- **Compute**: EC2 instances with IAM roles
- **Storage**: S3 with versioning and lifecycle policies
- **Database**: DynamoDB with GSI for queries
- **Load Balancer**: Application Load Balancer
- **Network**: VPC with public/private subnets
- **Monitoring**: CloudWatch, CloudTrail

## Quick Start

### Prerequisites
- AWS Account with appropriate permissions
- Node.js 18+ installed locally (for development)
- SSH key pair for EC2 access

### Local Development

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd cloudscholar
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your AWS configuration
   npm run dev
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   # Edit .env with API URL
   npm run dev
   ```

4. **Access the Application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3000

### Demo Accounts

| Username | Password | Role | Permissions |
|----------|----------|------|-------------|
| `admin` | `Admin@123` | Admin | Full access - view, upload, delete any document |
| `r1` | `Researcher@123` | Researcher | Upload documents, view own uploads |
| `v1` | `Viewer@123` | Viewer | View and download all documents |

## AWS Deployment

### Console-Only Deployment

Follow the comprehensive deployment guide in `aws-config/deployment-guide.md` for step-by-step AWS Console instructions.

### Quick Deployment Checklist

1. **VPC Setup**
   - [ ] Create VPC with public/private subnets
   - [ ] Configure Internet Gateway and NAT Gateways
   - [ ] Set up route tables

2. **S3 Configuration**
   - [ ] Create S3 bucket with unique name
   - [ ] Configure bucket policy and CORS
   - [ ] Enable versioning and encryption

3. **DynamoDB Setup**
   - [ ] Create CloudScholarDocuments table
   - [ ] Create CloudScholarUsers table with sample data
   - [ ] Configure Global Secondary Index

4. **IAM Configuration**
   - [ ] Create EC2 instance role with S3/DynamoDB permissions
   - [ ] Create security groups for ALB and EC2

5. **EC2 Deployment**
   - [ ] Launch EC2 instances with IAM role
   - [ ] Deploy application code
   - [ ] Configure environment variables

6. **Load Balancer**
   - [ ] Create Application Load Balancer
   - [ ] Configure target groups and health checks

### Environment Variables

#### Backend (.env)
```bash
NODE_ENV=production
PORT=3000
AWS_REGION=us-east-1
S3_BUCKET=your-bucket-name
DDB_TABLE=CloudScholarDocuments
DDB_USERS_TABLE=CloudScholarUsers
JWT_SECRET=your-super-secret-jwt-key
FRONTEND_URL=http://your-alb-dns-name
```

#### Frontend (.env)
```bash
VITE_API_BASE_URL=http://your-alb-dns-name/api
VITE_NODE_ENV=production
```

## API Documentation

### Authentication Endpoints

```bash
POST /api/auth/login
# Body: { "username": "admin", "password": "Admin@123" }
# Response: { "token": "jwt-token", "user": {...} }

GET /api/auth/verify
# Headers: { "Authorization": "Bearer jwt-token" }
# Response: { "valid": true, "user": {...} }
```

### Document Endpoints

```bash
GET /api/documents
# Headers: { "Authorization": "Bearer jwt-token" }
# Response: { "documents": [...], "pagination": {...} }

POST /api/documents
# Headers: { "Authorization": "Bearer jwt-token" }
# Body: FormData with file, title, description, author
# Response: { "document": {...} }

GET /api/documents/:id/download
# Headers: { "Authorization": "Bearer jwt-token" }
# Response: { "downloadUrl": "presigned-s3-url" }

DELETE /api/documents/:id
# Headers: { "Authorization": "Bearer jwt-token" }
# Role: Admin only
# Response: { "message": "Document deleted successfully" }
```

### Health Check

```bash
GET /api/health
# Response: { "status": "ok", "time": "2024-01-01T00:00:00.000Z" }
```

## Database Schema

### CloudScholarDocuments Table
```json
{
  "documentId": "uuid-string",           // Partition Key
  "title": "Document Title",
  "description": "Document description",
  "author": "Author Name",
  "uploader": "username",                // GSI Partition Key
  "roleAtUpload": "researcher",
  "s3Key": "uploads/user/file.pdf",
  "s3Bucket": "bucket-name",
  "uploadedAt": "2024-01-01T00:00:00Z",  // GSI Sort Key
  "fileSize": 1048576,
  "originalFileName": "document.pdf",
  "contentType": "application/pdf"
}
```

### CloudScholarUsers Table
```json
{
  "username": "admin",                   // Partition Key
  "password": "$2a$10$hashedpassword",
  "role": "admin",
  "active": true,
  "createdAt": "2024-01-01T00:00:00Z"
}
```

## Security Features

- **No Hardcoded Credentials**: Uses IAM roles for AWS access
- **JWT Authentication**: Stateless authentication with configurable expiration
- **Role-Based Authorization**: Three-tier permission system
- **Pre-signed URLs**: Secure, time-limited download links
- **Input Validation**: File type and size validation
- **CORS Protection**: Configured for specific origins
- **Rate Limiting**: Protection against abuse
- **Encryption**: S3 server-side encryption, DynamoDB encryption at rest

## Monitoring and Logging

### Health Checks
- Application health endpoint: `/api/health`
- Detailed health with AWS service status: `/api/health/detailed`
- ALB target group health checks

### CloudWatch Integration
- Application logs to CloudWatch Logs
- Custom metrics for application performance
- Alarms for error rates and resource usage

### Cost Optimization
- S3 lifecycle policies for long-term storage
- DynamoDB on-demand billing
- EC2 instance right-sizing recommendations

## Development

### Project Structure
```
cloudscholar/
├── backend/                 # Node.js API server
│   ├── routes/             # API route handlers
│   ├── middleware/         # Authentication middleware
│   ├── package.json        # Backend dependencies
│   └── server.js           # Main server file
├── frontend/               # React application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── contexts/       # React contexts
│   │   └── main.jsx        # Application entry point
│   ├── package.json        # Frontend dependencies
│   └── index.html          # HTML template
├── aws-config/             # AWS configuration files
│   ├── iam-policy-ec2.json # IAM policy for EC2 role
│   ├── dynamodb-tables.json # DynamoDB table definitions
│   ├── s3-bucket-config.json # S3 bucket configuration
│   └── deployment-guide.md  # Detailed deployment guide
└── README.md               # This file
```

### Local Development Setup

1. **Install Dependencies**
   ```bash
   # Backend
   cd backend && npm install
   
   # Frontend
   cd frontend && npm install
   ```

2. **Configure Local Environment**
   - Set up LocalStack for local AWS services (optional)
   - Configure environment variables for development
   - Use development database or local DynamoDB

3. **Run Development Servers**
   ```bash
   # Backend (Terminal 1)
   cd backend && npm run dev
   
   # Frontend (Terminal 2)
   cd frontend && npm run dev
   ```

### Testing

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# Integration tests
npm run test:integration
```

### Building for Production

```bash
# Frontend build
cd frontend && npm run build

# Backend is ready to run with: npm start
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For deployment issues or questions:
1. Check the detailed deployment guide in `aws-config/deployment-guide.md`
2. Review AWS service documentation
3. Check CloudWatch logs for application issues
4. Verify IAM permissions and security group configurations

## Roadmap

- [ ] Multi-tenancy support
- [ ] Advanced search and filtering
- [ ] Document versioning
- [ ] Email notifications
- [ ] API rate limiting per user
- [ ] Document thumbnail generation
- [ ] Bulk upload functionality
- [ ] Advanced user management
- [ ] Audit logging
- [ ] Data export functionality

---

**CloudScholar v1.0.0** - Built for AWS, designed for researchers.
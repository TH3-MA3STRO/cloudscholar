const express = require('express');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { S3Client } = require('@aws-sdk/client-s3');

const router = express.Router();

// Initialize AWS clients for health checks
const ddbClient = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1'
});

// GET /api/health - Basic health check
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    service: 'CloudScholar API',
    version: '1.0.0',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      region: process.env.AWS_REGION || 'us-east-1'
    }
  });
});

// GET /api/health/detailed - Detailed health check with AWS services
router.get('/detailed', async (req, res) => {
  const healthCheck = {
    status: 'ok',
    time: new Date().toISOString(),
    service: 'CloudScholar API',
    version: '1.0.0',
    uptime: process.uptime(),
    checks: {
      database: { status: 'unknown' },
      storage: { status: 'unknown' },
      environment: { status: 'ok' }
    }
  };

  // Check DynamoDB connectivity
  try {
    await ddbClient.send(new (require('@aws-sdk/client-dynamodb').ListTablesCommand)({}));
    healthCheck.checks.database = {
      status: 'ok',
      service: 'DynamoDB',
      table: process.env.DDB_TABLE || 'CloudScholarDocuments'
    };
  } catch (error) {
    healthCheck.checks.database = {
      status: 'error',
      service: 'DynamoDB',
      error: error.message,
      table: process.env.DDB_TABLE || 'CloudScholarDocuments'
    };
    healthCheck.status = 'degraded';
  }

  // Check S3 connectivity
  try {
    await s3Client.send(new (require('@aws-sdk/client-s3').ListBucketsCommand)({}));
    healthCheck.checks.storage = {
      status: 'ok',
      service: 'S3',
      bucket: process.env.S3_BUCKET || 'not-configured'
    };
  } catch (error) {
    healthCheck.checks.storage = {
      status: 'error',
      service: 'S3',
      error: error.message,
      bucket: process.env.S3_BUCKET || 'not-configured'
    };
    healthCheck.status = 'degraded';
  }

  // Check environment variables
  const requiredEnvVars = ['S3_BUCKET', 'DDB_TABLE', 'JWT_SECRET'];
  const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

  if (missingEnvVars.length > 0) {
    healthCheck.checks.environment = {
      status: 'warning',
      message: 'Some environment variables are not configured',
      missing: missingEnvVars
    };
    if (healthCheck.status === 'ok') {
      healthCheck.status = 'warning';
    }
  } else {
    healthCheck.checks.environment = {
      status: 'ok',
      message: 'All required environment variables are configured'
    };
  }

  // Set overall status
  if (healthCheck.checks.database.status === 'error' || healthCheck.checks.storage.status === 'error') {
    healthCheck.status = 'error';
  }

  const statusCode = healthCheck.status === 'error' ? 503 : 200;
  res.status(statusCode).json(healthCheck);
});

// GET /api/health/ready - Readiness probe for Kubernetes/container orchestration
router.get('/ready', async (req, res) => {
  try {
    // Check if the service is ready to accept traffic
    const isReady = process.env.S3_BUCKET && process.env.DDB_TABLE;

    if (isReady) {
      res.json({
        status: 'ready',
        time: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        status: 'not ready',
        time: new Date().toISOString(),
        message: 'Required configuration missing'
      });
    }
  } catch (error) {
    res.status(503).json({
      status: 'not ready',
      time: new Date().toISOString(),
      error: error.message
    });
  }
});

// GET /api/health/live - Liveness probe for Kubernetes/container orchestration
router.get('/live', (req, res) => {
  res.json({
    status: 'alive',
    time: new Date().toISOString(),
    uptime: process.uptime()
  });
});

module.exports = router;

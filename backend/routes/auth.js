const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const router = express.Router();

// Initialize DynamoDB client
const ddbClient = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

// In-memory user store (fallback if DynamoDB users table doesn't exist)
const defaultUsers = [
  {
    username: 'admin',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMye1j8t6RpfD7yI2RQHH3K5sKPFe/cRGPG', // Admin@123
    role: 'admin'
  },
  {
    username: 'r1',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMye4Vj8t6RpfD7yI2RQHH3K5sKPFe/cRGPG', // Researcher@123
    role: 'researcher'
  },
  {
    username: 'v1',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMye8Zj8t6RpfD7yI2RQHH3K5sKPFe/cRGPG', // Viewer@123
    role: 'viewer'
  }
];

// Helper function to get user from DynamoDB or fallback to in-memory
async function getUser(username) {
  try {
    // Try to get from DynamoDB first
    const params = {
      TableName: process.env.DDB_USERS_TABLE || 'CloudScholarUsers',
      Key: { username }
    };

    const result = await ddbDocClient.send(new GetCommand(params));

    if (result.Item) {
      return result.Item;
    }
  } catch (error) {
    console.log('DynamoDB users table not available, using default users:', error.message);
  }

  // Fallback to in-memory users
  return defaultUsers.find(user => user.username === username);
}

// Helper function to validate password
async function validatePassword(plainPassword, hashedPassword) {
  try {
    return await bcrypt.compare(plainPassword, hashedPassword);
  } catch (error) {
    console.error('Password validation error:', error);
    return false;
  }
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        error: 'Missing credentials',
        message: 'Username and password are required'
      });
    }

    // Get user
    const user = await getUser(username);

    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Username or password is incorrect'
      });
    }

    // Validate password
    const isValidPassword = await validatePassword(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Username or password is incorrect'
      });
    }

    // Generate JWT token
    const tokenPayload = {
      sub: user.username,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET || 'cloudscholar-secret-key');

    // Return success response
    res.json({
      message: 'Login successful',
      token,
      user: {
        username: user.username,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Login failed',
      message: 'An error occurred during login'
    });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  // Since we're using stateless JWT, logout is handled client-side
  res.json({
    message: 'Logout successful'
  });
});

// GET /api/auth/verify - Verify token validity
router.get('/verify', (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'No token provided',
        message: 'Authorization header is required'
      });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'cloudscholar-secret-key');

    res.json({
      valid: true,
      user: {
        username: decoded.sub,
        role: decoded.role
      }
    });

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token expired',
        message: 'Please log in again'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Invalid token',
        message: 'Please log in again'
      });
    }

    console.error('Token verification error:', error);
    res.status(500).json({
      error: 'Verification failed',
      message: 'An error occurred during token verification'
    });
  }
});

// GET /api/auth/users - List all users (admin only)
router.get('/users', async (req, res) => {
  try {
    // Verify admin access
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'cloudscholar-secret-key');

    if (decoded.role !== 'admin') {
      return res.status(403).json({
        error: 'Access denied',
        message: 'Admin role required'
      });
    }

    try {
      // Try to get from DynamoDB
      const params = {
        TableName: process.env.DDB_USERS_TABLE || 'CloudScholarUsers'
      };

      const result = await ddbDocClient.send(new ScanCommand(params));
      const users = result.Items.map(user => ({
        username: user.username,
        role: user.role
      }));

      res.json({ users });
    } catch (error) {
      // Fallback to default users
      const users = defaultUsers.map(user => ({
        username: user.username,
        role: user.role
      }));

      res.json({ users });
    }

  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({
      error: 'Failed to list users',
      message: 'An error occurred while fetching users'
    });
  }
});

module.exports = router;

const jwt = require('jsonwebtoken');

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Access denied',
      message: 'No token provided or invalid format'
    });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'cloudscholar-secret-key');
    req.user = {
      username: decoded.sub,
      role: decoded.role
    };
    next();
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
    return res.status(500).json({
      error: 'Authentication failed',
      message: 'An error occurred during authentication'
    });
  }
};

// Middleware to check if user has admin role
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Please authenticate first'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Admin role required'
    });
  }

  next();
};

// Middleware to check if user has researcher or admin role
const requireResearcher = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Please authenticate first'
    });
  }

  if (req.user.role !== 'researcher' && req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Researcher or admin role required'
    });
  }

  next();
};

// Middleware to check if user has any valid role (viewer, researcher, or admin)
const requireValidRole = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Please authenticate first'
    });
  }

  const validRoles = ['viewer', 'researcher', 'admin'];
  if (!validRoles.includes(req.user.role)) {
    return res.status(403).json({
      error: 'Access denied',
      message: 'Valid role required'
    });
  }

  next();
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireResearcher,
  requireValidRole
};

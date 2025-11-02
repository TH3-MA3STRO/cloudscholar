const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, ScanCommand, QueryCommand, GetCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { authenticateToken, requireAdmin, requireResearcher } = require('../middleware/auth');

const router = express.Router();

// Initialize AWS clients
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1'
});

const ddbClient = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

// Configure multer for file uploads
const upload = multer({
  dest: '/tmp/uploads/',
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only allow PDF files
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

// Helper function to upload file to S3
async function uploadToS3(filePath, key, originalName) {
  const fileStream = fs.createReadStream(filePath);
  const stats = fs.statSync(filePath);

  const uploadParams = {
    Bucket: process.env.S3_BUCKET,
    Key: key,
    Body: fileStream,
    ContentType: 'application/pdf',
    Metadata: {
      'original-name': originalName,
      'uploaded-at': new Date().toISOString()
    }
  };

  await s3Client.send(new PutObjectCommand(uploadParams));
  return {
    bucket: process.env.S3_BUCKET,
    key: key,
    size: stats.size
  };
}

// Helper function to delete file from S3
async function deleteFromS3(key) {
  const deleteParams = {
    Bucket: process.env.S3_BUCKET,
    Key: key
  };

  await s3Client.send(new DeleteObjectCommand(deleteParams));
}

// Helper function to generate pre-signed URL for download
async function generateDownloadUrl(key) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key
  });

  const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 600 }); // 10 minutes
  return signedUrl;
}

// POST /api/documents - Upload a new document
router.post('/', authenticateToken, requireResearcher, upload.single('file'), async (req, res) => {
  let tempFilePath = null;

  try {
    const { title, description, author } = req.body;
    const file = req.file;

    // Validate required fields
    if (!title || !description || !author || !file) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'Title, description, author, and file are required'
      });
    }

    tempFilePath = file.path;
    const documentId = uuidv4();
    const timestamp = new Date().toISOString();
    const s3Key = `uploads/${req.user.username}/${timestamp.split('T')[0]}/${documentId}.pdf`;

    // Upload to S3
    const s3Result = await uploadToS3(tempFilePath, s3Key, file.originalname);

    // Save metadata to DynamoDB
    const documentItem = {
      documentId,
      title: title.trim(),
      description: description.trim(),
      author: author.trim(),
      uploader: req.user.username,
      roleAtUpload: req.user.role,
      s3Key: s3Result.key,
      s3Bucket: s3Result.bucket,
      uploadedAt: timestamp,
      fileSize: s3Result.size,
      originalFileName: file.originalname,
      contentType: 'application/pdf'
    };

    const putParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
      Item: documentItem
    };

    await ddbDocClient.send(new PutCommand(putParams));

    // Clean up temp file
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }

    res.status(201).json({
      message: 'Document uploaded successfully',
      document: documentItem
    });

  } catch (error) {
    console.error('Upload error:', error);

    // Clean up temp file on error
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch (cleanupError) {
        console.error('Error cleaning up temp file:', cleanupError);
      }
    }

    res.status(500).json({
      error: 'Upload failed',
      message: 'An error occurred while uploading the document'
    });
  }
});

// GET /api/documents - List documents based on user role
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, author } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let documents = [];

    if (req.user.role === 'admin') {
      // Admin can see all documents
      const scanParams = {
        TableName: process.env.DDB_TABLE || 'CloudScholarDocuments'
      };
      const result = await ddbDocClient.send(new ScanCommand(scanParams));
      documents = result.Items || [];

    } else if (req.user.role === 'researcher') {
      // Researcher can only see their own uploads
      const scanParams = {
        TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
        FilterExpression: 'uploader = :uploader',
        ExpressionAttributeValues: {
          ':uploader': req.user.username
        }
      };
      const result = await ddbDocClient.send(new ScanCommand(scanParams));
      documents = result.Items || [];

    } else if (req.user.role === 'viewer') {
      // Viewer can see all documents but without sensitive info
      const scanParams = {
        TableName: process.env.DDB_TABLE || 'CloudScholarDocuments'
      };
      const result = await ddbDocClient.send(new ScanCommand(scanParams));
      documents = result.Items || [];

    } else {
      return res.status(403).json({
        error: 'Access denied',
        message: 'Invalid role'
      });
    }

    // Apply search filters
    if (search) {
      const searchTerm = search.toLowerCase();
      documents = documents.filter(doc =>
        doc.title.toLowerCase().includes(searchTerm) ||
        doc.description.toLowerCase().includes(searchTerm) ||
        doc.author.toLowerCase().includes(searchTerm)
      );
    }

    if (author) {
      documents = documents.filter(doc =>
        doc.author.toLowerCase().includes(author.toLowerCase())
      );
    }

    // Sort by upload date (newest first)
    documents.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    // Apply pagination
    const totalDocuments = documents.length;
    const paginatedDocuments = documents.slice(offset, offset + parseInt(limit));

    // Format response based on user role
    const formattedDocuments = paginatedDocuments.map(doc => {
      const baseDoc = {
        documentId: doc.documentId,
        title: doc.title,
        description: doc.description,
        author: doc.author,
        uploader: doc.uploader,
        uploadedAt: doc.uploadedAt,
        fileSize: doc.fileSize,
        originalFileName: doc.originalFileName
      };

      // Add role-specific fields
      if (req.user.role === 'admin') {
        baseDoc.roleAtUpload = doc.roleAtUpload;
        baseDoc.s3Key = doc.s3Key;
        baseDoc.s3Bucket = doc.s3Bucket;
      }

      return baseDoc;
    });

    res.json({
      documents: formattedDocuments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalDocuments,
        pages: Math.ceil(totalDocuments / parseInt(limit))
      },
      userRole: req.user.role
    });

  } catch (error) {
    console.error('List documents error:', error);
    res.status(500).json({
      error: 'Failed to retrieve documents',
      message: 'An error occurred while fetching documents'
    });
  }
});

// GET /api/documents/:id - Get specific document details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const getParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
      Key: { documentId: id }
    };

    const result = await ddbDocClient.send(new GetCommand(getParams));

    if (!result.Item) {
      return res.status(404).json({
        error: 'Document not found',
        message: 'The requested document does not exist'
      });
    }

    const document = result.Item;

    // Check access permissions
    if (req.user.role === 'researcher' && document.uploader !== req.user.username) {
      return res.status(403).json({
        error: 'Access denied',
        message: 'You can only view your own documents'
      });
    }

    res.json({
      document: document
    });

  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({
      error: 'Failed to retrieve document',
      message: 'An error occurred while fetching the document'
    });
  }
});

// GET /api/documents/:id/download - Generate download URL for document
router.get('/:id/download', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const getParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
      Key: { documentId: id }
    };

    const result = await ddbDocClient.send(new GetCommand(getParams));

    if (!result.Item) {
      return res.status(404).json({
        error: 'Document not found',
        message: 'The requested document does not exist'
      });
    }

    const document = result.Item;

    // Check access permissions
    if (req.user.role === 'researcher' && document.uploader !== req.user.username) {
      return res.status(403).json({
        error: 'Access denied',
        message: 'You can only download your own documents'
      });
    }

    // Generate pre-signed URL
    const downloadUrl = await generateDownloadUrl(document.s3Key);

    res.json({
      downloadUrl: downloadUrl,
      fileName: document.originalFileName,
      expiresIn: 600 // 10 minutes
    });

  } catch (error) {
    console.error('Download URL generation error:', error);
    res.status(500).json({
      error: 'Failed to generate download URL',
      message: 'An error occurred while generating the download link'
    });
  }
});

// DELETE /api/documents/:id - Delete document (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Get document details first
    const getParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
      Key: { documentId: id }
    };

    const result = await ddbDocClient.send(new GetCommand(getParams));

    if (!result.Item) {
      return res.status(404).json({
        error: 'Document not found',
        message: 'The requested document does not exist'
      });
    }

    const document = result.Item;

    // Delete from S3
    await deleteFromS3(document.s3Key);

    // Delete from DynamoDB
    const deleteParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments',
      Key: { documentId: id }
    };

    await ddbDocClient.send(new DeleteCommand(deleteParams));

    res.json({
      message: 'Document deleted successfully',
      documentId: id,
      deletedBy: req.user.username
    });

  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({
      error: 'Failed to delete document',
      message: 'An error occurred while deleting the document'
    });
  }
});

// GET /api/documents/stats/summary - Get document statistics (admin only)
router.get('/stats/summary', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const scanParams = {
      TableName: process.env.DDB_TABLE || 'CloudScholarDocuments'
    };

    const result = await ddbDocClient.send(new ScanCommand(scanParams));
    const documents = result.Items || [];

    const stats = {
      totalDocuments: documents.length,
      totalSize: documents.reduce((sum, doc) => sum + (doc.fileSize || 0), 0),
      documentsByRole: {},
      documentsByUploader: {},
      recentUploads: documents
        .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
        .slice(0, 5)
        .map(doc => ({
          documentId: doc.documentId,
          title: doc.title,
          uploader: doc.uploader,
          uploadedAt: doc.uploadedAt
        }))
    };

    // Group by role
    documents.forEach(doc => {
      const role = doc.roleAtUpload || 'unknown';
      stats.documentsByRole[role] = (stats.documentsByRole[role] || 0) + 1;
    });

    // Group by uploader
    documents.forEach(doc => {
      const uploader = doc.uploader || 'unknown';
      stats.documentsByUploader[uploader] = (stats.documentsByUploader[uploader] || 0) + 1;
    });

    res.json(stats);

  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      error: 'Failed to retrieve statistics',
      message: 'An error occurred while fetching document statistics'
    });
  }
});

module.exports = router;

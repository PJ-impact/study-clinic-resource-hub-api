const express = require('express');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const path = require('path');
const { nanoid } = require('nanoid');
const { all, get, run, transaction } = require('../db');
const { authenticate, requireContributor } = require('../middleware/auth');
const { createError } = require('../utils/errors');
const { 
  CLOUDINARY_CLOUD_NAME, 
  CLOUDINARY_API_KEY, 
  CLOUDINARY_API_SECRET 
} = require('../config');

const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET
});

// Setup Cloudinary Storage for Multer
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'resource-hub',
    // Removed allowed_formats to allow more file types like txt, ppt, etc.
    resource_type: 'auto', 
    public_id: (req, file) => {
      const ext = path.extname(file.originalname) || '';
      const baseName = path.basename(file.originalname, ext);
      return `${Date.now()}-${nanoid(4)}-${baseName}`;
    }
  }
});

const upload = multer({ storage });

function validateLevelDepartment(level, department) {
  if (!level) return;

  if (level === 'Level 600' && department !== 'Pharmacy') {
    throw createError(
      400,
      'VALIDATION_ERROR',
      'Level 600 is only available for Pharmacy.',
      { field: 'level' }
    );
  }

  if (
    level === 'Level 500' &&
    department !== 'Pharmacy' &&
    department !== 'Architecture'
  ) {
    throw createError(
      400,
      'VALIDATION_ERROR',
      'Level 500 is only available for Pharmacy or Architecture.',
      { field: 'level' }
    );
  }
}

router.get('/', async (req, res, next) => {
  try {
    const {
      department,
      category,
      level,
      type,
      sort,
      limit,
      offset,
      page,
      pageSize
    } = req.query;

    const filters = [];
    const params = [];

    if (department) {
      filters.push('r.department = ?');
      params.push(department);
    }

    if (category) {
      filters.push('LOWER(r.category) = LOWER(?)');
      params.push(category);
    }

    if (level) {
      filters.push('r.level = ?');
      params.push(level);
    }

    if (type) {
      filters.push('r.type = ?');
      params.push(String(type).toUpperCase());
    }

    const whereClause = filters.length
      ? `WHERE ${filters.join(' AND ')}`
      : '';

    const parsedPageSize = parseInt(pageSize || limit, 10);
    const size =
      Number.isFinite(parsedPageSize) && parsedPageSize > 0
        ? Math.min(parsedPageSize, 100)
        : 20;

    let offsetValue = 0;

    if (page) {
      const pageNumber = parseInt(page, 10) || 1;
      offsetValue = (pageNumber - 1) * size;
    } else if (offset) {
      const numericOffset = parseInt(offset, 10);
      offsetValue = Number.isFinite(numericOffset) && numericOffset >= 0
        ? numericOffset
        : 0;
    }

    let orderBy = 'r.created_at DESC';
    if (sort === 'popular') {
      orderBy = 'r.downloads DESC, r.created_at DESC';
    }

    const items = await all(
      `
        SELECT
          r.id,
          r.title,
          r.description,
          r.type,
          r.url,
          r.downloads,
          r.category,
          r.department,
          r.level,
          r.created_at AS createdAt,
          u.id AS uploaderId,
          u.name AS uploaderName,
          u.email AS uploaderEmail
        FROM resources r
        LEFT JOIN users u ON u.id = r.uploader_id
        ${whereClause}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
      `,
      [...params, size, offsetValue]
    );

    const totalRow = await get(
      `
        SELECT COUNT(*) as count
        FROM resources r
        ${whereClause}
      `,
      params
    );

    const total = totalRow ? parseInt(totalRow.count, 10) : 0;

    res.json({
      items: items.map(row => ({
        id: row.id,
        title: row.title,
        description: row.description,
        type: row.type,
        url: row.url,
        downloads: row.downloads,
        category: row.category,
        department: row.department,
        level: row.level,
        createdAt: row.createdat || row.createdAt,
        uploader: row.uploaderid || row.uploaderId
          ? {
              id: row.uploaderid || row.uploaderId,
              name: row.uploadername || row.uploaderName,
              email: row.uploaderemail || row.uploaderEmail
            }
          : null
      })),
      total
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const resource = await get(
      `
        SELECT
          r.id,
          r.title,
          r.description,
          r.type,
          r.url,
          r.downloads,
          r.category,
          r.department,
          r.level,
          r.created_at AS createdAt,
          u.id AS uploaderId,
          u.name AS uploaderName,
          u.email AS uploaderEmail
        FROM resources r
        LEFT JOIN users u ON u.id = r.uploader_id
        WHERE r.id = ?
      `,
      [req.params.id]
    );

    if (!resource) {
      throw createError(404, 'NOT_FOUND', 'Resource not found');
    }

    res.json({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      type: resource.type,
      url: resource.url,
      downloads: resource.downloads,
      category: resource.category,
      department: resource.department,
      level: resource.level,
      createdAt: resource.createdat || resource.createdAt,
      uploader: resource.uploaderid || resource.uploaderId
        ? {
            id: resource.uploaderid || resource.uploaderId,
            name: resource.uploadername || resource.uploaderName,
            email: resource.uploaderemail || resource.uploaderEmail
          }
        : null
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  requireContributor,
  upload.single('file'),
  async (req, res, next) => {
    try {
      console.log('--- UPLOAD ATTEMPT ---');
      console.log('Body:', req.body);
      console.log('File:', req.file ? {
        fieldname: req.file.fieldname,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        path: req.file.path
      } : 'No file');

      if (req.file_error) {
        throw createError(400, 'UPLOAD_ERROR', req.file_error);
      }
      const {
        title,
        description,
        type,
        department,
        category,
        level,
        videoUrl
      } = req.body || {};

      if (!title) {
        throw createError(
          400,
          'VALIDATION_ERROR',
          'Title is required',
          { field: 'title' }
        );
      }

      if (!type) {
        throw createError(
          400,
          'VALIDATION_ERROR',
          'Type is required',
          { field: 'type' }
        );
      }

      const typeUpper = String(type).toUpperCase();

      if (typeUpper !== 'DOCUMENT' && typeUpper !== 'VIDEO') {
        throw createError(
          400,
          'VALIDATION_ERROR',
          'Type must be DOCUMENT or VIDEO',
          { field: 'type' }
        );
      }

      validateLevelDepartment(level, department);

      let url;

      if (typeUpper === 'DOCUMENT') {
        if (!req.file) {
          throw createError(
            400,
            'VALIDATION_ERROR',
            'File is required for DOCUMENT type',
            { field: 'file' }
          );
        }

        // Cloudinary returns the full URL in req.file.path
        url = req.file.path;
      } else {
        if (videoUrl) {
          url = videoUrl;
        } else if (req.file) {
          url = req.file.path;
        } else {
          throw createError(
            400,
            'VALIDATION_ERROR',
            'videoUrl or file is required for VIDEO type',
            { field: 'videoUrl' }
          );
        }
      }

      const id = nanoid();
      const createdAt = new Date().toISOString();

      await run(
        `
        INSERT INTO resources (
          id,
          title,
          description,
          type,
          url,
          downloads,
          category,
          department,
          level,
          created_at,
          uploader_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          id,
          title,
          description || null,
          typeUpper,
          url,
          0,
          category || null,
          department || null,
          level || null,
          createdAt,
          req.user.id
        ]
      );

      res.status(201).json({
        id,
        title,
        type: typeUpper,
        url,
        department: department || null,
        level: level || null,
        category: category || null,
        downloads: 0,
        createdAt
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/download', async (req, res, next) => {
  try {
    const resource = await transaction(async () => {
      const row = await get('SELECT * FROM resources WHERE id = ?', [
        req.params.id
      ]);

      if (!row) {
        return null;
      }

      await run(
        'UPDATE resources SET downloads = downloads + 1 WHERE id = ?',
        [req.params.id]
      );

      return row;
    });

    if (!resource) {
      throw createError(404, 'NOT_FOUND', 'Resource not found');
    }

    res.json({ url: resource.url });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

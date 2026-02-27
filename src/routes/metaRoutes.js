const express = require('express');
const { all, get } = require('../db');
const { createError } = require('../utils/errors');

const router = express.Router();

router.get('/departments', async (req, res, next) => {
  try {
    const departments = await all(
      `
        SELECT id, name, slug, description
        FROM departments
        ORDER BY name
      `
    );

    res.json(
      departments.map(d => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.get('/departments/:slug', async (req, res, next) => {
  try {
    const department = await get(
      `
        SELECT id, name, slug, description
        FROM departments
        WHERE slug = ?
      `,
      [req.params.slug]
    );

    if (!department) {
      throw createError(404, 'NOT_FOUND', 'Department not found');
    }

    res.json({
      id: department.id,
      name: department.name,
      slug: department.slug,
      description: department.description
    });
  } catch (err) {
    next(err);
  }
});

router.get('/growth-categories', async (req, res, next) => {
  try {
    const categories = await all(
      `
        SELECT id, name, slug, description
        FROM growth_categories
        ORDER BY name
      `
    );

    res.json(
      categories.map(c => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description
      }))
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;

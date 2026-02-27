const { Pool } = require('pg');
const { hashSync } = require('bcryptjs');
const { nanoid } = require('nanoid');
const { DATABASE_URL } = require('./config');

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

/**
 * PostgreSQL uses $1, $2 for parameters instead of ?
 */
function convertParams(sql) {
  let index = 1;
  return sql.replace(/\?/g, () => `$${index++}`);
}

async function run(sql, params) {
  const result = await pool.query(convertParams(sql), params || []);
  return result;
}

async function get(sql, params) {
  const result = await pool.query(convertParams(sql), params || []);
  return result.rows[0];
}

async function all(sql, params) {
  const result = await pool.query(convertParams(sql), params || []);
  return result.rows;
}

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function runMigrations() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT,
      role TEXT NOT NULL,
      department TEXT,
      access_key TEXT,
      created_at TEXT NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS growth_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      downloads INTEGER NOT NULL DEFAULT 0,
      category TEXT,
      department TEXT,
      level TEXT,
      created_at TEXT NOT NULL,
      uploader_id TEXT REFERENCES users(id) ON DELETE SET NULL
    )
  `);
}

async function seedReferenceData() {
  const departmentDefs = [
    { name: 'Computer Science', slug: 'computer-science', description: null },
    { name: 'Pharmacy', slug: 'pharmacy', description: null },
    { name: 'HR', slug: 'hr', description: null },
    { name: 'Law', slug: 'law', description: null },
    { name: 'Public Health', slug: 'public-health', description: null },
    { name: 'Nursing', slug: 'nursing', description: null },
    { name: 'Accounting', slug: 'accounting', description: null },
    { name: 'Marketing', slug: 'marketing', description: null },
    { name: 'Banking & Finance', slug: 'banking-finance', description: null },
    { name: 'Psychology', slug: 'psychology', description: null },
    { name: 'Architecture', slug: 'architecture', description: null },
    { name: 'IT', slug: 'it', description: null },
    { name: 'Civil Engineering', slug: 'civil-engineering', description: null },
    { name: 'Communications', slug: 'communications', description: null },
    { name: 'Management', slug: 'management', description: null },
    { name: 'Fashion Design', slug: 'fashion-design', description: null },
    { name: 'Interior Design', slug: 'interior-design', description: null },
    { name: 'Real Estate', slug: 'real-estate', description: null },
    { name: 'University-Wide', slug: 'university-wide', description: null }
  ];

  for (const d of departmentDefs) {
    const existing = await get(
      'SELECT id FROM departments WHERE slug = ?',
      [d.slug]
    );

    if (!existing) {
      await run(
        'INSERT INTO departments (id, name, slug, description) VALUES (?, ?, ?, ?)',
        [nanoid(), d.name, d.slug, d.description]
      );
    }
  }

  const growthDefs = [
    { name: 'Spiritual', slug: 'spiritual', description: null },
    { name: 'Personal', slug: 'personal', description: null },
    { name: 'Career', slug: 'career', description: null }
  ];

  for (const g of growthDefs) {
    const existing = await get(
      'SELECT id FROM growth_categories WHERE slug = ?',
      [g.slug]
    );

    if (!existing) {
      await run(
        'INSERT INTO growth_categories (id, name, slug, description) VALUES (?, ?, ?, ?)',
        [nanoid(), g.name, g.slug, g.description]
      );
    }
  }

  const now = new Date().toISOString();
  const seedPassword = 'password123';
  const passwordHash = hashSync(seedPassword, 10);

  const studentEmail = 'student@university.edu';
  const contributorEmail = 'faculty@university.edu';

  let student = await get(
    'SELECT * FROM users WHERE email = ?',
    [studentEmail]
  );

  if (!student) {
    const studentId = nanoid();
    await run(
      `
        INSERT INTO users (
          id,
          email,
          password_hash,
          name,
          role,
          department,
          access_key,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        studentId,
        studentEmail,
        passwordHash,
        'Alice Student',
        'STUDENT',
        'Computer Science',
        null,
        now
      ]
    );
    student = await get('SELECT * FROM users WHERE id = ?', [studentId]);
  }

  let contributor = await get(
    'SELECT * FROM users WHERE email = ?',
    [contributorEmail]
  );

  if (!contributor) {
    const contributorId = nanoid();
    await run(
      `
        INSERT INTO users (
          id,
          email,
          password_hash,
          name,
          role,
          department,
          access_key,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        contributorId,
        contributorEmail,
        passwordHash,
        'Dr. Bob Smith',
        'CONTRIBUTOR',
        null,
        'FACULTY-KEY-2024',
        now
      ]
    );
    contributor = await get('SELECT * FROM users WHERE id = ?', [
      contributorId
    ]);
  }

  const resourceDefs = [
    {
      title: 'Intro to Algorithms Notes',
      description:
        'Concise summary of core algorithm concepts for exam prep.',
      type: 'DOCUMENT',
      url: '/uploads/sample-intro-to-algorithms.pdf',
      downloads: 42,
      category: 'Career',
      department: 'Computer Science',
      level: 'Level 200'
    },
    {
      title: 'Web Development Starter Project',
      description:
        'Starter template for modern React and Next.js projects.',
      type: 'DOCUMENT',
      url: '/uploads/sample-web-dev-starter.zip',
      downloads: 27,
      category: 'Career',
      department: 'IT',
      level: 'Level 300'
    },
    {
      title: 'Clinical Pharmacology Overview',
      description: 'High-level overview of key pharmacology concepts.',
      type: 'VIDEO',
      url: 'https://videos.example.com/pharmacology-overview',
      downloads: 18,
      category: 'Personal',
      department: 'Pharmacy',
      level: 'Level 500'
    },
    {
      title: 'Case Law Revision Pack',
      description:
        'Key cases and summaries for constitutional and corporate law.',
      type: 'DOCUMENT',
      url: '/uploads/sample-case-law-pack.pdf',
      downloads: 35,
      category: 'Career',
      department: 'Law',
      level: 'Level 400'
    },
    {
      title: 'Mindfulness for Students',
      description:
        'Short guided practice to support spiritual and mental wellbeing.',
      type: 'VIDEO',
      url: 'https://videos.example.com/mindfulness-students',
      downloads: 12,
      category: 'Spiritual',
      department: 'University-Wide',
      level: 'Level 100'
    }
  ];

  await transaction(async () => {
    for (const r of resourceDefs) {
      const existing = await get(
        'SELECT id FROM resources WHERE title = ? AND department = ?',
        [r.title, r.department]
      );

      if (!existing) {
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
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            nanoid(),
            r.title,
            r.description,
            r.type,
            r.url,
            r.downloads,
            r.category,
            r.department,
            r.level,
            now,
            contributor.id
          ]
        );
      }
    }
  });
}

const init = (async () => {
  if (!DATABASE_URL) {
    console.error('DATABASE_URL is not defined in environment variables');
    return;
  }
  await runMigrations();
  await seedReferenceData();
})();

module.exports = {
  pool,
  run,
  get,
  all,
  transaction,
  init
};

const { init, pool } = require('./src/db');

async function seed() {
  console.log('--- Starting Database Seeding ---');
  try {
    // init calls runMigrations and seedReferenceData internally
    await init;
    console.log('--- Seeding Completed Successfully ---');
  } catch (error) {
    console.error('--- Seeding Failed ---');
    console.error(error);
    process.exit(1);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

seed();

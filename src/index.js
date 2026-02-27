const { createApp } = require('./server');
const { PORT } = require('./config');
const { init } = require('./db');

async function start() {
  try {
    await init;
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Resource Hub API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();

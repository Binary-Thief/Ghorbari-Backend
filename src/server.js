const app = require('./app');
const env = require('./config/env');
const { sequelize } = require('./models');

async function start() {
  await sequelize.authenticate();
  console.log('Database connected');

  if (env.DB_AUTO_SYNC && env.NODE_ENV !== 'production') {
    await sequelize.sync({ alter: true });
    console.log('Database tables synced');
  }

  const server = app.listen(env.PORT, () =>
    console.log(`Ghorbari API on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`)
  );

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});

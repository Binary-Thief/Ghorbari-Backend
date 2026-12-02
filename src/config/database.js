const { Sequelize } = require('sequelize');
const env = require('./env');

// PostgreSQL in dev/prod. Tests use sqlite::memory: (same code, zero setup).
const sequelize = new Sequelize(env.DATABASE_URL, {
  logging: false,
  dialectOptions: env.DB_SSL ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  define: { underscored: true },
});

module.exports = sequelize;

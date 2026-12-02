// Creates/updates tables from the models. Fine for development.
// For production, switch to real migrations (sequelize-cli or umzug).
const { sequelize } = require('../src/models');

sequelize
  .sync({ alter: true })
  .then(() => { console.log('Tables are in sync'); return sequelize.close(); })
  .catch((e) => { console.error(e); process.exit(1); });

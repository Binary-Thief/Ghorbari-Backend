const sequelize = require('../config/database');
const User = require('./User');
const VerificationCode = require('./VerificationCode');
const RefreshToken = require('./RefreshToken');

User.hasMany(VerificationCode, { foreignKey: 'userId', onDelete: 'CASCADE' });
VerificationCode.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(RefreshToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'userId' });

module.exports = { sequelize, User, VerificationCode, RefreshToken };

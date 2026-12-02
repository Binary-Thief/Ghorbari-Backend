const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

// Long-lived login sessions. The raw token lives only on the user's device;
// the database keeps its SHA-256 hash.
class RefreshToken extends Model {}

RefreshToken.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    revokedAt: { type: DataTypes.DATE, allowNull: true },
    replacedById: { type: DataTypes.UUID, allowNull: true },
    userAgent: { type: DataTypes.STRING(255), allowNull: true },
    ip: { type: DataTypes.STRING(64), allowNull: true },
  },
  { sequelize, modelName: 'RefreshToken', tableName: 'refresh_tokens', indexes: [{ fields: ['user_id'] }] }
);

module.exports = RefreshToken;

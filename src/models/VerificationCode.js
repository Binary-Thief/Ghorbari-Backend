const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

// One-time codes for: verify_email, verify_phone, reset_password.
// Only a keyed hash of the code is stored, never the code itself.
class VerificationCode extends Model {}

VerificationCode.PURPOSES = ['verify_email', 'verify_phone', 'reset_password'];

VerificationCode.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    purpose: { type: DataTypes.STRING(30), allowNull: false, validate: { isIn: [VerificationCode.PURPOSES] } },
    codeHash: { type: DataTypes.STRING(64), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    consumedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'VerificationCode',
    tableName: 'verification_codes',
    indexes: [{ fields: ['user_id', 'purpose'] }],
  }
);

module.exports = VerificationCode;

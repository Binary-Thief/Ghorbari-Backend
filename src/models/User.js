const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class User extends Model {
  // Never leak secrets in API responses
  toJSON() {
    const v = { ...this.get() };
    delete v.passwordHash;
    delete v.failedLoginAttempts;
    delete v.lockedUntil;
    return v;
  }
}

User.ROLES = ['buyer', 'owner', 'agent', 'admin'];
User.REGISTRABLE_ROLES = ['buyer', 'owner', 'agent']; // admin is never self-registered

User.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    fullName: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    phone: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'buyer', validate: { isIn: [User.ROLES] } },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active', validate: { isIn: [['active', 'suspended']] } },
    isEmailVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isPhoneVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    failedLoginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lockedUntil: { type: DataTypes.DATE, allowNull: true },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    passwordChangedAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, modelName: 'User', tableName: 'users' }
);

module.exports = User;

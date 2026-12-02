const bcrypt = require('bcryptjs');
const env = require('../config/env');

exports.hashPassword = (plain) => bcrypt.hash(plain, env.BCRYPT_ROUNDS);
exports.comparePassword = (plain, hash) => bcrypt.compare(plain, hash);

// Compared when a user is not found, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', env.BCRYPT_ROUNDS);
exports.fakeCompare = (plain) => bcrypt.compare(plain, DUMMY_HASH);

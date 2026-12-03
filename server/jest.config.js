module.exports = {
  testEnvironment: 'node',
  testTimeout: 30000,
  transform: {},
  setupFiles: ['<rootDir>/tests/env.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  testMatch: ['<rootDir>/tests/**/*.test.js'],
};
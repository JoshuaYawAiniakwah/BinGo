const mongoose = require('mongoose');

// Tests use their own database, never your development data.
const TEST_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/bingo_test';

beforeAll(async () => {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });

  // Safety: tests delete data, so refuse to run against anything that isn't a test database.
  if (!mongoose.connection.name.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests against "${mongoose.connection.name}". The database name must end in _test.`
    );
  }

  // Loading the app registers every model.
  require('../src/app');
  // Build indexes up front: the nearby search needs the geo index, and the
  // duplicate-rating check needs the unique index.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

// Every test starts from an empty database.
beforeEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.close();
});

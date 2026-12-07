// A MongoDB server for development, so nothing has to be installed system-wide.
// Data is kept in backend/.mongo-data between runs. Production should set
// MONGODB_URI to a real database instead.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const dbPath = join(import.meta.dirname, '..', '.mongo-data');
mkdirSync(dbPath, { recursive: true });

const server = await MongoMemoryServer.create({
  instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' },
});
console.log(`MongoDB is running at ${server.getUri()} (Ctrl+C to stop)`);

const stop = async () => {
  await server.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

import "dotenv/config";

if (!process.env.TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
// Point the app's db module at the test database before anything imports it.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

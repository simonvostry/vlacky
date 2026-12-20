import { defineConfig } from 'drizzle-kit';
import { requireTestFile } from './scripts/test-database';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: { url: requireTestFile() },
});

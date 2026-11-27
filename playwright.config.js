import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  timeout: 30_000,
  workers: 1, // each test launches its own browser with the extension loaded
  reporter: 'list',
});

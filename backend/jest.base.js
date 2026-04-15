/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    // Strip .js extension from imports (TypeScript ESM convention)
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { useESM: true }],
  },
  testMatch: ['**/*.test.ts'],
  // Run tests serially within a file — avoids port conflicts on app.inject()
  testRunner: 'jest-circus/runner',
  // Fail fast: one test failure stops the suite
  bail: 1,
  // Never let a test suite hang — 30 s wall-clock limit per test
  testTimeout: 30_000,
  clearMocks: true,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/server.ts',       // entry point — not unit-testable
    '!src/**/index.ts',     // re-export barrels
    '!src/**/*.d.ts',
  ],
  coverageThresholds: {
    global: {
      lines: 70,
      functions: 70,
      branches: 60,
    },
  },
};

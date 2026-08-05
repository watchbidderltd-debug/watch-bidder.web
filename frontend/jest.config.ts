import type { Config } from 'jest';
import nextJest from 'next/jest.js';

// `next/jest` wires up the SWC transform, module aliases (@/*), CSS stubs and
// .env loading, so component tests run against the same compilation the app
// does. Set up per the Next 16 guide in node_modules/next/dist/docs.
const createJestConfig = nextJest({ dir: './' });

const config: Config = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // tsconfig declares `paths` without a `baseUrl`, which next/jest cannot
  // derive a mapping from, so the @/* alias is spelled out here. Left in
  // tsconfig as-is: the build and the editor both resolve it fine.
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};

export default createJestConfig(config);

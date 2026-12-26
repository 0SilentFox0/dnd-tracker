import { vi } from 'vitest';

// only the rules root: a server root here would load modules before a file's vi.mock registers
import '@/lib/test/install-systems';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';

// without a local database every file skips itself, which would leave the CI job green
if (process.env.CI && !isLocalDevDatabaseEnv())
    throw new Error('CI must run the integration tests on a local database');

// the tests call handlers outside a Next request, where cookies() throws
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'uk',
}));

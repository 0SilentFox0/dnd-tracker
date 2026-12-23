import { vi } from 'vitest';

// only the rules root: a server root here would load modules before a file's vi.mock registers
import '@/lib/test/install-systems';

// the tests call handlers outside a Next request, where cookies() throws
vi.mock('@/lib/i18n/request-locale', () => ({
    getRequestLocale: async () => 'uk',
}));

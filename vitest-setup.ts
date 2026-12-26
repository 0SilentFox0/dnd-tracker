import { afterAll, beforeAll, inject, vi } from 'vitest';

import { resetRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { resetFakeModules } from '@/lib/test/fake-modules';

// node files never touch DOM matchers; loading jest-dom there costs ~60 s of setup per run
if (typeof document !== 'undefined') {
    await import('@testing-library/jest-dom/vitest');

    const { cleanup } = await import('@testing-library/react');

    // first evaluation in a worker sees happy-dom's own globals; mockMatchMedia overwrites one, and a stubGlobal made
    // over fake timers puts the fake frame functions back after useRealTimers
    const pristine = globalThis as {
        happyMatchMedia?: typeof window.matchMedia;
        happyFrames?: Pick<
            typeof globalThis,
            'requestAnimationFrame' | 'cancelAnimationFrame'
        >;
    };

    pristine.happyMatchMedia ??= window.matchMedia;
    pristine.happyFrames ??= { requestAnimationFrame, cancelAnimationFrame };

    // shared (non-isolated) workers keep the DOM between files
    beforeAll(() => {
        cleanup();
        document.body.innerHTML = '';
        for (const el of [document.documentElement, document.body])
            for (const { name } of [...el.attributes]) el.removeAttribute(name);
        window.matchMedia = pristine.happyMatchMedia!;
        Object.assign(globalThis, pristine.happyFrames);
        localStorage.clear();
        sessionStorage.clear();
    });
}

// lets timer/global/env stubs run in shared workers without leaking into the next file
afterAll(() => {
    resetRealIntl();
    resetFakeModules();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

// only the rules root: server/UI roots drag the whole server/component graph into the module cache before a test's vi.mock registers; tests import those roots themselves
if (inject('installSystems')) {
    await import('@/lib/utils/rules/systems/registry');
}

process.env.DATABASE_URL ??=
    'postgresql://placeholder:placeholder@localhost:5432/placeholder';

// no test sends a real event: the local keys are the production app; signing stays the real one
vi.mock('pusher', async (importOriginal) => {
    const { default: Real } = await importOriginal<{
        default: typeof import('pusher');
    }>();

    const sent = async () => new Response('{}') as never;

    class Offline extends Real {
        post = sent;
        get = sent;
    }

    return { default: Offline };
});

// next/font only works inside the Next compiler; components that import components/hud/fonts need a stub
vi.mock('next/font/google', () => ({
    Alegreya: () => ({ variable: '' }),
    Alegreya_SC: () => ({ variable: '' }),
    Alegreya_Sans: () => ({ variable: '' }),
    EB_Garamond: () => ({ variable: '' }),
}));

// onboarding hints pull TanStack Query and the network; screen tests do not need them (their own test does vi.unmock)
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
    PlayerSheetHint: () => null,
}));

// next-intl returns the key with a namespace prefix; a file that calls enableRealIntl() gets the real library
vi.mock('next-intl', async (importOriginal) => {
    const { switchableNextIntl } = await import('@/lib/i18n/test/next-intl-mock');

    return switchableNextIntl(await importOriginal());
});

vi.mock('next-intl/server', async () => {
    const { makeT } = await import('@/lib/i18n/test/mock-t');

    return {
        getTranslations: async (arg?: string | { namespace?: string }) =>
            makeT(typeof arg === 'string' ? arg : arg?.namespace),
        getLocale: async () => 'uk',
        getFormatter: async () => ({
            number: (value: number) => String(value),
        }),
    };
});

vi.mock('@/lib/i18n/translate/translator', async () => {
    const { makeT } = await import('@/lib/i18n/test/mock-t');

    return {
        getTranslator: async (_locale: string, namespace?: string) =>
            makeT(namespace),
    };
});

vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'uk',
}));

// lib/db creates PrismaClient on import; without a URL even tests that never hit the DB fail
process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:1/test';

declare module 'vitest' {
    interface ProvidedContext {
        installSystems: boolean;
    }
}

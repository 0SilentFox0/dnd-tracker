import { vi } from 'vitest';

// test seams for modules most server tests mock; vitest.config aliases each specifier to a lib/test/fake-* wrapper
export type FakedModule =
    | '@/lib/db'
    | '@/lib/utils/api/api-auth'
    | '@/lib/auth';

type Factory = () => Record<string, unknown>;

const factories = new Map<FakedModule, Factory>();

const built = new Map<FakedModule, Record<string, unknown>>();

/** Same contract as `vi.mock(spec, factory)` without forcing the file into the isolated project; undone after the file. */
export function fakeModule(spec: FakedModule, factory: Factory): void {
    factories.set(spec, factory);
    built.delete(spec);
}

// factory runs on first use, like vi.mock, so it may reference consts declared below the call
export function fakeOf(spec: FakedModule): Record<string, unknown> | undefined {
    const factory = factories.get(spec);

    if (!factory) return undefined;

    if (!built.has(spec)) built.set(spec, factory());

    return built.get(spec);
}

type Fn = (...args: never[]) => unknown;

const resettable: Array<{ mockReset(): void }> = [];

/** vi.fn per export that calls the file's fake when one is set, else the real function; mockReset falls back to that dispatch. */
type Fakeable<T> = {
    [K in keyof T]: T[K] extends Fn ? ReturnType<typeof vi.fn<T[K]>> : T[K];
};

export function fakeableFunctions<T extends Record<string, unknown>>(
    spec: FakedModule,
    real: T
): Fakeable<T> {
    const out: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(real)) {
        out[key] =
            typeof value === 'function'
                ? vi.fn(function (this: unknown, ...args: unknown[]) {
                      const fake = fakeOf(spec);

                      const impl = (
                          fake && key in fake ? fake[key] : value
                      ) as (...a: unknown[]) => unknown;

                      return impl.apply(this, args);
                  })
                : value;
    }

    resettable.push(...Object.values(out).filter(vi.isMockFunction));

    return out as Fakeable<T>;
}

export function resetFakeModules(): void {
    factories.clear();
    built.clear();
    for (const fn of resettable) fn.mockReset();
}

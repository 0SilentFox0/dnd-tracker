// @vitest-environment happy-dom
import {
    act,
    type ReactNode,
    startTransition,
    Suspense,
    use,
    useDeferredValue,
    useEffect,
    useState,
} from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ pathname: '/campaigns/c' }));

// the React that Next bundles: the installed stable one has no ViewTransition
vi.mock('react', async () => {
    const react = await vi.importActual<{ default: object }>(
        'next/dist/compiled/react'
    );

    return { ...react.default, default: react.default };
});
vi.mock('react-dom/client', async () => {
    const dom = await vi.importActual<{ default: object }>(
        'next/dist/compiled/react-dom/client'
    );

    return { ...dom.default, default: dom.default };
});
vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));

import { SkeletonPage } from '@/components/common/skeleton';
import { PageTransition } from '@/components/layout/PageTransition';

let root: Root;

let show: (page: ReactNode) => void;

const started: (string | undefined)[] = [];

function Shell({ first }: { first: ReactNode }) {
    const [page, setPage] = useState(first);

    useEffect(() => {
        show = setPage;
    }, []);

    return <PageTransition>{page}</PageTransition>;
}

function Editor() {
    const [text, setText] = useState('');

    const preview = useDeferredValue(text);

    return (
        <>
            <button type="button" onClick={() => setText((v) => `${v}1`)} />
            <output>{preview}</output>
        </>
    );
}

function navigate(pathname: string, page: ReactNode) {
    return act(async () => {
        startTransition(() => {
            mocks.pathname = pathname;
            show(page);
        });
    });
}

const type = () =>
    act(async () => document.querySelector('button')?.click());

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    started.length = 0;
    mocks.pathname = '/campaigns/c';
    Object.assign(document, {
        fonts: { status: 'loaded' },
        startViewTransition: ({ update }: { update: () => void }) => {
            const page =
                document.querySelector<HTMLElement>('.page-transition');

            started.push(
                (page?.style as { viewTransitionClass?: string })
                    .viewTransitionClass
            );
            update();

            return {
                ready: Promise.resolve(),
                finished: Promise.resolve(),
                skipTransition: () => {},
            };
        },
    });
    document.documentElement.getAnimations = () => [];

    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(<Shell first={<Editor />} />));
});

afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    Reflect.deleteProperty(document, 'startViewTransition');
    Reflect.deleteProperty(document, 'fonts');
});

describe('PageTransition with the React of Next', () => {
    it('does not animate the page when a deferred preview catches up', async () => {
        await type();
        await type();

        expect(document.querySelector('output')?.textContent).toBe('11');
        expect(started).toEqual([]);
    });

    it('animates a navigation once, and typing on the new page not at all', async () => {
        await navigate('/campaigns/c/dm/artifacts/new', <Editor key="new" />);

        expect(started).toEqual(['page-vt']);

        await type();

        expect(started).toHaveLength(1);
    });

    it('stays still when the same path renders anew', async () => {
        await navigate('/campaigns/c', <p>refreshed</p>);

        expect(document.body.textContent).toContain('refreshed');
        expect(started).toEqual([]);
    });

    it('animates the page that replaces its loading screen', async () => {
        let arrive = () => {};

        const data = new Promise<void>((resolve) => (arrive = resolve));

        function Page() {
            use(data);

            return <Editor />;
        }

        await navigate(
            '/campaigns/c/dm/units',
            <Suspense
                key="units"
                fallback={<SkeletonPage label="loading">bones</SkeletonPage>}
            >
                <Page />
            </Suspense>
        );

        expect(document.body.textContent).toContain('bones');
        expect(started).toEqual(['page-vt']);

        await act(async () => arrive());

        expect(document.body.textContent).not.toContain('bones');
        expect(started).toEqual(['page-vt', 'page-vt']);

        await type();

        expect(document.querySelector('output')?.textContent).toBe('1');
        expect(started).toHaveLength(2);
    });
});

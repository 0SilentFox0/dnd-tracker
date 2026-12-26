// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SceneChapters } from '../SceneChapters';

import type { ScenarioPage, ScenarioPageSummary } from '@/types/campaign/scenario';

const pages = vi.hoisted(() => ({ data: [] as unknown[] }));

vi.mock('@/lib/hooks/scenario', () => ({
    useScenarioPages: () => pages,
    useSceneThumb: () => '/scenario/default-thumb.webp',
}));

vi.mock('@/lib/hooks/show', () => ({ useDeck: () => ({ data: undefined }) }));

vi.mock('next-intl', () => ({
    useTranslations: () => (key: string, v?: Record<string, unknown>) =>
        v ? `${key}:${JSON.stringify(v)}` : key,
}));

vi.mock('next/image', () => ({
    default: ({ fill, unoptimized, ...rest }: Record<string, unknown>) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" {...(rest as object)} data-fill={String(fill)} />
    ),
}));

afterEach(() => {
    cleanup();
    pages.data = [];
});

const summary = (id: string, title: string, sortOrder: number, status = 'ready') =>
    ({ id, kind: 'scene', arc: null, title, subtitle: null, status, sortOrder, characterId: null, version: 1, updatedAt: '' }) as ScenarioPageSummary;

const current = {
    ...summary('p2', 'Heist', 2),
    content: {
        legend: [],
        sections: [
            { id: 's1', title: 'Prep', played: true, rows: [] },
            { id: 's2', title: 'Break in', played: false, rows: [] },
        ],
    },
} as ScenarioPage;

const slot = vi.fn();

const setup = (mode: 'read' | 'edit' = 'read', onPick = vi.fn()) => {
    pages.data = [summary('p1', 'Intro', 1, 'played'), summary('p2', 'Heist', 2), summary('p3', 'Finale', 3, 'draft')];

    const view = render(
        <SceneChapters
            campaignId="c1"
            current={current}
            mode={mode}
            sections={{ active: 's2', slot }}
            onPick={onPick}
        />
    );

    return { ...view, onPick };
};

describe('SceneChapters', () => {
    it('expands only the active scene with numbered sections', () => {
        const { container } = setup();

        const secs = container.querySelectorAll('[data-sec]');

        expect(secs).toHaveLength(2);
        expect(secs[0].textContent).toContain('2.1');
        expect(secs[1].getAttribute('aria-current')).toBe('location');
    });

    it('marks done sections with a tick and data-done', () => {
        const { container } = setup();

        const done = container.querySelector('[data-sec="s1"]') as HTMLElement;

        expect(done.hasAttribute('data-done')).toBe(true);
        expect(done.textContent).toContain('✓');
        expect(container.querySelector('[data-sec="s2"]')?.hasAttribute('data-done')).toBe(false);
    });

    it('clicking a section calls onPick', () => {
        const { container, onPick } = setup();

        fireEvent.click(container.querySelector('[data-sec="s2"]') as HTMLElement);

        expect(onPick).toHaveBeenCalledWith('s2');
    });

    it('other scenes are links with played and draft status', () => {
        setup();

        const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));

        expect(hrefs).toContain('/campaigns/c1/dm/scenario/p1');
        expect(hrefs).toContain('/campaigns/c1/dm/scenario/p3');
        expect(screen.getByText(/✓ played/)).toBeTruthy();
        expect(screen.getByText('draft')).toBeTruthy();
    });

    it('edit mode hands the section list over to an empty slot', () => {
        setup('read');
        expect(slot).not.toHaveBeenCalled();

        cleanup();

        const { container } = setup('edit');

        expect(container.querySelectorAll('[data-sec]')).toHaveLength(0);
        expect(slot).toHaveBeenCalledWith(
            container.querySelector('.sd-sections-slot')
        );
    });

    it('sections nav is labelled and an empty scene still renders it', () => {
        pages.data = [summary('p2', 'Heist', 2)];

        const empty = {
            ...current,
            content: { legend: [], sections: [] },
        } as ScenarioPage;

        const { container } = render(
            <SceneChapters campaignId="c1" current={empty} mode="read" onPick={vi.fn()} />
        );

        expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('sections.nav');
        expect(container.querySelectorAll('[data-sec]')).toHaveLength(0);
    });

    it('done marker has an accessible label and only the active section is current', () => {
        const { container } = setup();

        expect(screen.getByLabelText('sections.done')).toBeTruthy();
        expect(container.querySelectorAll('[aria-current="location"]')).toHaveLength(1);
    });

    it('section links point at their anchors', () => {
        const { container } = setup();

        expect(container.querySelector('[data-sec="s1"]')?.getAttribute('href')).toBe('#sec-s1');
    });
});

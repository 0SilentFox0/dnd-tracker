// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CatalogBanner } from '../CatalogBanner';
import { CatalogRow } from '../CatalogRow';
import { CatalogShell } from '../CatalogShell';

afterEach(cleanup);

const STATS = [
    { key: 'a', icon: <i />, value: 12, label: 'Alpha' },
    { key: 'b', icon: <i />, value: '3/4', label: 'Beta' },
];

describe('CatalogBanner', () => {
    it('renders every stat value with its label', () => {
        render(<CatalogBanner stats={STATS} />);
        expect(screen.getByText('12')).toBeTruthy();
        expect(screen.getByText('Alpha')).toBeTruthy();
        expect(screen.getByText('3/4')).toBeTruthy();
        expect(screen.getByText('Beta')).toBeTruthy();
    });

    it('renders art only when given', () => {
        const { container, rerender } = render(<CatalogBanner stats={STATS} />);

        expect(container.querySelector('[data-slot="catalog-art"]')).toBeNull();
        rerender(<CatalogBanner stats={STATS} art={<span>pic</span>} />);
        expect(
            container.querySelector('[data-slot="catalog-art"]')
        ).not.toBeNull();
        expect(screen.getByText('pic')).toBeTruthy();
    });
});

describe('CatalogRow', () => {
    it('renders all slots', () => {
        render(
            <CatalogRow
                icon={<i data-testid="ic" />}
                title="Title"
                eyebrow="Eyebrow"
                description="Desc"
                slots={{
                    details: <b>Details</b>,
                    aside: <b>Aside</b>,
                    action: <b>Action</b>,
                }}
            />
        );
        for (const text of [
            'Title',
            'Eyebrow',
            'Desc',
            'Details',
            'Aside',
            'Action',
        ]) {
            expect(screen.getByText(text)).toBeTruthy();
        }
        expect(screen.getByTestId('ic')).toBeTruthy();
    });

    it('truncates the title and lets the body shrink', () => {
        render(<CatalogRow icon={<i />} title="Very long title" />);

        const title = screen.getByText('Very long title');

        expect(title.className).toContain('truncate');
        expect(title.parentElement?.className).toContain('min-w-0');
    });

    it('omits empty optional parts', () => {
        const { container } = render(<CatalogRow icon={<i />} title="T" />);

        expect(container.querySelector('p')).toBeNull();
    });
});

describe('CatalogShell', () => {
    it('renders header, banner, toolbar, hint and children', () => {
        const { container } = render(
            <CatalogShell
                header={{ title: 'Page', subtitle: 'Sub', actions: <b>Act</b> }}
                banner={{ stats: STATS }}
                toolbar={<b>Tool</b>}
                hint={<b>Hint</b>}
            >
                <b>Body</b>
            </CatalogShell>
        );

        for (const text of [
            'Page',
            'Sub',
            'Act',
            'Alpha',
            'Tool',
            'Hint',
            'Body',
        ]) {
            expect(screen.getByText(text)).toBeTruthy();
        }
        expect(container.querySelector('nav')).toBeNull();
    });

    it('omits the banner without stats', () => {
        render(
            <CatalogShell header={{ title: 'Page' }}>
                <b>Body</b>
            </CatalogShell>
        );
        expect(screen.queryByRole('group')).toBeNull();
    });

    it('renders the rail in a labelled nav', () => {
        render(
            <CatalogShell
                header={{ title: 'Page' }}
                rail={{ label: 'Rail', node: <b>RailNode</b> }}
            >
                <b>Body</b>
            </CatalogShell>
        );

        const nav = screen.getByRole('navigation', { name: 'Rail' });

        expect(nav.textContent).toContain('RailNode');
    });
});

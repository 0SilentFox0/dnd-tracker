// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Breadcrumbs } from '@/components/layout/header/Breadcrumbs';
import { useMarkNotFound } from '@/lib/hooks/common';

let path = '/';

vi.mock('next/navigation', () => ({ usePathname: () => path }));

afterEach(cleanup);

describe('Breadcrumbs', () => {
    it('labels come from common.breadcrumbs keys', () => {
        path = '/campaigns/abc/character/new';
        render(<Breadcrumbs />);

        expect(
            screen
                .getByText('common.header.home')
                .closest('a')
                ?.getAttribute('href')
        ).toBe('/campaigns');
        expect(
            screen.queryByText('common.breadcrumbs.segments.campaigns')
        ).toBeNull();
        expect(
            screen.getByText('common.breadcrumbs.ids.campaigns')
        ).toBeTruthy();
        expect(
            screen.getByText('common.breadcrumbs.segments.character')
        ).toBeTruthy();
        expect(
            screen.getByText('common.breadcrumbs.segments.new')
        ).toBeTruthy();
    });

    it('unknown id under unknown parent is details', () => {
        path = '/campaigns/abc/zzz/q';
        render(<Breadcrumbs />);

        expect(
            screen.getAllByText('common.breadcrumbs.details').length
        ).toBeGreaterThan(0);
    });

    it('last crumb reads not-found while the 404 marker is mounted', () => {
        path = '/campaigns/abc/zzz';

        const Marker = () => {
            useMarkNotFound();

            return null;
        };

        render(
            <>
                <Breadcrumbs />
                <Marker />
            </>
        );

        expect(screen.getByText('common.breadcrumbs.notFound')).toBeTruthy();
    });

    it('a rules group ends at the rules, not at the world map', () => {
        path = '/campaigns/abc/dm/rules/world';
        render(<Breadcrumbs />);

        expect(
            screen.queryByText('common.breadcrumbs.segments.world')
        ).toBeNull();
        expect(screen.getByText('common.dmSections.rules').tagName).toBe(
            'SPAN'
        );
    });
});

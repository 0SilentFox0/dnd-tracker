// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellUpcastTable } from '../SpellUpcastTable';
import { NS } from './fixtures';

import '@/lib/test/install-systems';
import { campaignRulesWrapper } from '@/components/spells/__tests__/campaign-rules-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'c1' }) }));

afterEach(cleanup);

const render = (Rules = campaignRulesWrapper()) =>
    renderWithIntl(
        <Rules>
            <SpellUpcastTable
                upcast={{ levels: [2, 3], dice: ['2d6', '3d6'] }}
            />
        </Rules>,
        { locale: 'en', namespaces: NS }
    );

const rows = (container: HTMLElement) =>
    [...container.querySelectorAll('tr')].map((row) =>
        [...row.children].map((cell) => cell.textContent)
    );

describe('SpellUpcastTable', () => {
    it('counts by slots where the system pays', async () => {
        const { container } = await render();

        expect(rows(container)).toEqual([
            ['Slot', '2', '3'],
            ['Dice', '2d6', '3d6'],
        ]);
    });

    it('counts by level and prices each one in a mana campaign', async () => {
        const { container } = await render(
            campaignRulesWrapper({
                payment: 'mana',
                prices: [1, 2, 4, 5, 6, 7, 8, 9, 10],
            })
        );

        expect(rows(container)).toEqual([
            ['Level', '2', '3'],
            ['Dice', '2d6', '3d6'],
            ['Mana', '2', '4'],
        ]);
    });
});

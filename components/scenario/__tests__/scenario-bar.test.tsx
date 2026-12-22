// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { History } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioBar } from '@/components/scenario';
import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

afterEach(cleanup);

enableRealIntl();

describe('ScenarioBar', () => {
    it('crumbs: back arrow, campaign and scenario links, bold current title', () => {
        render(
            <ScenarioBar
                crumbs={{ campaignId: 'c1', title: 'Викрадення' }}
                actions={<button type="button">Редагувати</button>}
                menu={[{ label: 'Версії', icon: History, onSelect: vi.fn() }]}
            />
        );

        const hrefs = screen
            .getAllByRole('link')
            .map((a) => a.getAttribute('href'));

        expect(hrefs).toContain('/campaigns/c1');
        expect(hrefs).toContain('/campaigns/c1/dm/scenario');
        expect(
            screen.getByText('Викрадення').getAttribute('aria-current')
        ).toBe('page');
        expect(screen.getByRole('button', { name: 'Редагувати' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Версії' })).toBeTruthy();
    });

    it('burger and panel buttons appear only when their handlers are passed', () => {
        const onScenes = vi.fn();

        const onOpen = vi.fn();

        const { rerender } = render(
            <ScenarioBar crumbs={{ campaignId: 'c1', title: 'Б' }} menu={[]} />
        );

        expect(screen.queryByRole('button', { name: 'Сцени' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Відкрити панель' })).toBeNull();

        rerender(
            <ScenarioBar
                crumbs={{ campaignId: 'c1', title: 'Б', onScenes }}
                panel={{ onOpen }}
                menu={[]}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Сцени' }));
        fireEvent.click(screen.getByRole('button', { name: 'Відкрити панель' }));

        expect(onScenes).toHaveBeenCalled();
        expect(onOpen).toHaveBeenCalled();
    });

    it('renders the section pager slot before the actions', () => {
        render(
            <ScenarioBar
                crumbs={{ campaignId: 'c1', title: 'Б' }}
                pager={<span>5.1 / 5.6</span>}
                actions={<button type="button">Дія</button>}
                menu={[]}
            />
        );

        const pager = screen.getByText('5.1 / 5.6');

        const action = screen.getByRole('button', { name: 'Дія' });

        expect(
            pager.compareDocumentPosition(action) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });
});

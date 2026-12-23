// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SectionHeaderEditor } from '@/components/scenario/editor/chrome/SectionHeaderEditor';
import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

afterEach(cleanup);

enableRealIntl();

describe('SectionHeaderEditor', () => {
    it('shows the number, a display-only icon, the title input and the order buttons', () => {
        const actions = {
            onTitle: vi.fn(),
            onMove: vi.fn(),
            onRemove: vi.fn(),
        };

        const { container } = render(
            <SectionHeaderEditor
                section={{
                    id: 's1',
                    title: 'Орлине Гніздо',
                    played: false,
                    icon: 'rest',
                    trackId: 't1',
                    rows: [],
                }}
                number="2.3"
                actions={actions}
            />
        );

        expect(screen.getByText('2.3')).toBeTruthy();
        expect(
            container
                .querySelector('[data-section-icon]')
                ?.getAttribute('data-section-icon')
        ).toBe('rest');
        expect(screen.getAllByRole('button')).toHaveLength(3);

        fireEvent.change(screen.getByLabelText('Назва розділу'), {
            target: { value: 'Гніздо' },
        });
        expect(actions.onTitle).toHaveBeenCalledWith('Гніздо');
    });
});

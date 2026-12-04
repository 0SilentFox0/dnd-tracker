// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RestPills } from '../RestPills';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

describe('RestPills', () => {
    afterEach(cleanup);

    it('renders a translated pill per item with values', () => {
        render(
            <RestPills
                items={[
                    {
                        id: 'exhaustion',
                        tone: 'npc',
                        values: { level: 2 },
                    },
                    { id: 'shortRest', tone: 'accent' },
                ]}
            />
        );

        expect(screen.getByText('Виснаження 2')).toBeInTheDocument();
        expect(screen.getByText('Короткий відпочинок')).toBeInTheDocument();
    });

    it('renders nothing for no items', () => {
        const { container } = render(<RestPills items={[]} />);

        expect(container).toBeEmptyDOMElement();
    });
});

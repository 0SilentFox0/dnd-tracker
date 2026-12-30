// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ToastHost } from '@/components/common/shell/ToastHost';
import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

describe('ToastHost', () => {
    it('paints the toast with palette surface tokens only', () => {
        render(
            <ToastHost
                toasts={[{ id: 'a', text: 'Saved' }]}
                onDismiss={() => {}}
            />
        );

        const card = screen.getByText('Saved').closest('div') as HTMLElement;

        expect(card).toHaveClass('bg-hud-panel', 'text-hud-ink', 'border-hud-line');
        expect(card.className).not.toMatch(/rgba|#[0-9a-f]{3}/i);
    });
});

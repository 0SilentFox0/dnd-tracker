// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useServiceActorName } from '@/lib/i18n/react/use-service-actor-name';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

function Probe() {
    const name = useServiceActorName();

    return (
        <span>
            {[name('system'), name('dm'), String(name('hero-1'))].join('|')}
        </span>
    );
}

describe('useServiceActorName', () => {
    it('локалізує системного актора і ДМ, для решти — null', async () => {
        const { container } = await renderWithIntl(<Probe />, {
            locale: 'en',
            namespaces: ['battleCommon'],
        });

        expect(container.textContent).toBe('System|DM|null');
    });
});

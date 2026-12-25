// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { readableMessage, setNetworkNotice } from '@/lib/api/network-error';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { catalog } from '@/lib/i18n/test/text';
import { QueryProvider } from '@/lib/providers/query-provider';

describe('the network notice', () => {
    beforeAll(() => enableRealIntl());

    afterEach(() => {
        cleanup();
        setNetworkNotice(null);
    });

    it.each(['uk', 'en'] as const)('is installed in %s', (locale) => {
        render(
            <IntlWrapper locale={locale}>
                <QueryProvider>{null}</QueryProvider>
            </IntlWrapper>
        );

        const { common } = catalog(locale) as { common: { networkError: string } };

        expect(common.networkError).toBeTruthy();
        expect(readableMessage('Failed to fetch')).toBe(common.networkError);
    });
});

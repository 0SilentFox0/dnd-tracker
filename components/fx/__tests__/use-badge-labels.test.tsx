// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useFxBadgeLabels } from '../use-badge-labels';

import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { textRef } from '@/lib/i18n/translate/text-ref';

enableRealIntl();

const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlWrapper locale="en">{children}</IntlWrapper>
);

describe('useFxBadgeLabels', () => {
    it('uses the neutral core text without a module', () => {
        const { result } = renderHook(() => useFxBadgeLabels(), { wrapper });

        expect(result.current.raincloud).toBe('-2');
        expect(result.current.rust).toBe('-2 AC');
    });

    it('takes the module text from fx.badges', () => {
        const { result } = renderHook(
            () =>
                useFxBadgeLabels({
                    badges: {
                        raincloud: textRef('spells.fx.badges.siphon', {
                            value: 2,
                        }),
                    },
                }),
            { wrapper }
        );

        expect(result.current.raincloud).toBe('-2% damage');
        expect(result.current.rust).toBe('-2 AC');
    });
});

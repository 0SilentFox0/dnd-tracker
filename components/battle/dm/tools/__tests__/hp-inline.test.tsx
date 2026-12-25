// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HpInline } from '../HpInline';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { D20_MODULE } from '@/systems/d20';

enableRealIntl();

afterEach(cleanup);

const hp = (id: string, currentHp: number) => {
    const p = makeParticipant({ id });

    p.combatStats.currentHp = currentHp;
    p.combatStats.maxHp = 40;

    return p;
};

const field = () => screen.getByLabelText('HP') as HTMLInputElement;

describe('HpInline', () => {
    it('re-seeds when the participant changes', () => {
        const { rerender } = render(
            <HpInline
                participant={hp('a', 30)}
                pending={false}
                hpLabel={D20_MODULE.progression.hpLabel}
                onApply={vi.fn()}
            />
        );

        expect(field().value).toBe('30');

        rerender(
            <HpInline
                participant={hp('b', 8)}
                pending={false}
                hpLabel={D20_MODULE.progression.hpLabel}
                onApply={vi.fn()}
            />
        );

        expect(field().value).toBe('8');
    });

    it('re-seeds on an external HP change', () => {
        const { rerender } = render(
            <HpInline
                participant={hp('a', 30)}
                pending={false}
                hpLabel={D20_MODULE.progression.hpLabel}
                onApply={vi.fn()}
            />
        );

        rerender(
            <HpInline
                participant={hp('a', 12)}
                pending={false}
                hpLabel={D20_MODULE.progression.hpLabel}
                onApply={vi.fn()}
            />
        );

        expect(field().value).toBe('12');
    });
});

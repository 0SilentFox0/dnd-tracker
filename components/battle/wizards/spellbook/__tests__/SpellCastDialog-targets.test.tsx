// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({}),
}));

import { SpellCastDialog } from '../SpellCastDialog';

import { render } from '@/lib/i18n/test/render-uk';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    IN_FOG,
    OUT_OF_SIGHT,
} from '@/lib/utils/battle/validation/unseen-place';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

afterEach(cleanup);

type Props = Parameters<typeof SpellCastDialog>[0];

const named = (id: string) => {
    const p = makeParticipant({ id });

    return { ...p, basicInfo: { ...p.basicInfo, id, name: id } };
};

const is = (id: string) => (p: BattleParticipant) => p.basicInfo.id === id;

it('says why a target cannot be chosen', () => {
    const book = {
        state: {
            step: 'targets',
            targetIds: [],
            pick: { targetMode: 'single', diceSlots: [] },
        },
        view: {
            targets: ['near', 'distant', 'ghost', 'shade', 'undead'].map(named),
            slot: { options: [] },
            chain: [],
            inRange: is('near'),
            filteredOut: is('undead'),
            unseenPlace: (p: BattleParticipant) =>
                is('ghost')(p)
                    ? IN_FOG
                    : is('shade')(p)
                      ? OUT_OF_SIGHT
                      : null,
        },
        actions: { close: vi.fn(), back: vi.fn(), toggleTarget: vi.fn() },
    } as unknown as Props['book'];

    render(<SpellCastDialog book={book} />);

    const row = (name: string) => {
        const button = screen.getByText(name).closest('button');

        return [button?.disabled, button?.querySelector('.italic')?.textContent];
    };

    expect(row('near')).toEqual([false, undefined]);
    expect(row('distant')).toEqual([true, 'Поза дальністю']);
    expect(row('ghost')).toEqual([true, 'У тумані']);
    expect(row('shade')).toEqual([true, 'Ціль поза полем зору']);
    expect(row('undead')).toEqual([true, 'Не підходить']);
});

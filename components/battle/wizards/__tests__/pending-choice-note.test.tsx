// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PendingChoiceNote } from '@/components/battle/wizards/PendingChoiceNote';
import { BattleSceneDataContext } from '@/lib/hooks/battle';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('PendingChoiceNote', () => {
    it.each([
        ['a critical roll', { triggers: [{}] }, true],
        ['a reaction window', { kind: 'reaction', offers: [] }, false],
        ['a choice of a reaction to a blow', { triggers: [] }, false],
    ])('speaks of the DM only for %s', (_name, pendingChoice, shown) => {
        render(
            <BattleSceneDataContext.Provider
                value={{ battle: { pendingChoice } } as unknown as BattleSceneValue}
            >
                <PendingChoiceNote />
            </BattleSceneDataContext.Provider>
        );

        expect(!!screen.queryByText(/ДМ обирає ефект/)).toBe(shown);
    });
});

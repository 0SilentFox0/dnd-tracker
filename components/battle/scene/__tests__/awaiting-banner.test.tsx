// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AwaitingDmBanner } from '@/components/battle/scene/banners/AwaitingDmBanner';
import {
    BattleSceneChromeContext,
    BattleSceneContext,
    BattleSceneDataContext,
} from '@/lib/hooks/battle';
import type { BattleSceneChrome, BattleSceneValue } from '@/lib/hooks/battle/types';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

function renderBanner(isDM: boolean, open: boolean) {
    const setOpen = vi.fn();

    const value = {
        viewer: { isDM },
        dialogs: { awaitingDm: { open, setOpen } },
    } as unknown as BattleSceneValue;

    render(
        <BattleSceneDataContext.Provider value={value}>
            <BattleSceneChromeContext.Provider
                value={value as unknown as BattleSceneChrome}
            >
                <BattleSceneContext.Provider value={value}>
                    <AwaitingDmBanner />
                </BattleSceneContext.Provider>
            </BattleSceneChromeContext.Provider>
        </BattleSceneDataContext.Provider>
    );

    return setOpen;
}

describe('AwaitingDmBanner', () => {
    it('гравець бачить очікування рішення ДМ', () => {
        renderBanner(false, false);
        expect(screen.getByText('Очікуємо рішення ДМ')).toBeTruthy();
    });

    it('ДМ після закриття діалогу бачить кнопку, що відкриває його знову', () => {
        const setOpen = renderBanner(true, false);

        fireEvent.click(
            screen.getByRole('button', { name: /Бій чекає вашого рішення/ })
        );
        expect(setOpen).toHaveBeenCalledWith(true);
    });

    it('поки діалог відкритий, ДМ бачить неактивний банер', () => {
        renderBanner(true, true);
        expect(
            (
                screen.getByRole('button', {
                    name: /Бій чекає вашого рішення/,
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });
});

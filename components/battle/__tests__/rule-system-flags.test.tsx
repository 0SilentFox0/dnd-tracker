// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { EffectLine } from '@/components/battle/hud/EffectLine';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { ReactionSpellButton } from '@/components/battle/turn/ReactionSpellButton';
import { ReadiedAttackButton } from '@/components/battle/turn/ReadiedAttackButton';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ParticipantSide } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

const scene = (system?: string) =>
    fakeScene({ system, knownSpells: ['shield'] });

const list = (system?: string) => {
    const { wrapper } = scene(system);

    render(
        <TooltipProvider>
            <ParticipantList side={ParticipantSide.ALLY} />
        </TooltipProvider>,
        { wrapper }
    );
};

describe('прапорці системи правил у HUD бою', () => {
    afterEach(cleanup);

    it('ParticipantList: AC лише для d20, підпис Рани лише для wfrp', () => {
        list();
        expect(screen.getAllByText('12').length).toBeGreaterThan(0);
        expect(screen.queryByText(/Рани/)).toBeNull();
        cleanup();

        list('wfrp');
        expect(screen.queryByText('12')).toBeNull();
        expect(screen.getByText('Рани 20 / 20')).toBeTruthy();
    });

    it('ParticipantDetails: секція Броня лише для d20', () => {
        for (const [system, armor, wounds] of [
            [undefined, true, false],
            ['wfrp', false, true],
        ] as const) {
            const { wrapper, me } = scene(system);

            render(
                <TooltipProvider>
                    <ParticipantDetails participant={me} />
                </TooltipProvider>,
                { wrapper }
            );
            expect(!!screen.queryByText('Броня')).toBe(armor);
            expect(!!screen.queryByText('Рани 20 / 20')).toBe(wounds);
            cleanup();
        }
    });

    it('ReactionSpellButton і ReadiedAttackButton не рендеряться без реакції', () => {
        const { wrapper, me } = scene('wfrp');

        const { container } = render(
            <>
                <ReactionSpellButton participant={me} />
                <ReadiedAttackButton participant={me} />
            </>,
            { wrapper }
        );

        expect(container.textContent).toBe('');
    });

    it('EffectLine: рівень стану показується, а з hideLevels — ні', () => {
        const { wrapper, me } = scene('wfrp');

        const bleeding = applyWfrpConditionTo(me, {
            key: 'bleeding',
            levels: 3,
            round: 1,
            sourceName: textRef('battleWfrp.log.removed', {
                target: 'x',
                condition: 'y',
            }),
        }).participant.battleData.activeEffects[0];

        const { unmount } = render(
            <TooltipProvider>
                <EffectLine effects={[{ ...bleeding, level: 3 }]} />
            </TooltipProvider>,
            { wrapper }
        );

        expect(screen.getByText('×3')).toBeTruthy();
        unmount();

        render(
            <TooltipProvider>
                <EffectLine effects={[{ ...bleeding, level: 3 }]} hideLevels />
            </TooltipProvider>,
            { wrapper }
        );
        expect(screen.queryByText('×3')).toBeNull();
    });
});

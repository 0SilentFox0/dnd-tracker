// @vitest-environment happy-dom
import { cleanup, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/components/systems/registry';
import '@/lib/test/install-systems';
import { HeroMedallion } from '@/components/battle/participants/hero/HeroMedallion';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useBattleRules } from '@/lib/hooks/battle/scene/useBattleRules';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { WFRP_HEALTH_LINES } from '@/systems/wfrp/rules/combat/health-lines';

enableRealIntl();

describe('hpLabel: підпис HP за системою', () => {
    afterEach(cleanup);

    it('HeroMedallion: d20 — лише фігура, wfrp — «Рани» перед фігурою', () => {
        for (const [system, text] of [
            [undefined, '20 / 20'],
            ['wfrp', 'Рани 20 / 20'],
        ] as const) {
            const { wrapper, me } = fakeScene({ system });

            const { container } = render(
                <HeroMedallion hero={me} small={false} />,
                { wrapper }
            );

            expect(
                container.querySelector('[data-slot="hero-hp"]')?.textContent
            ).toBe(text);
            cleanup();
        }
    });

    it('HeroMedallion: a figure with the label shrinks to one line, a bare one keeps its size', () => {
        const sizeOf = (system?: string) => {
            const { wrapper, me } = fakeScene({ system });

            const { container } = render(
                <HeroMedallion hero={me} small={false} />,
                { wrapper }
            );

            const size = container
                .querySelector<HTMLElement>('.hud-medal-hp-num')
                ?.style.getPropertyValue('--fit');

            cleanup();

            return parseFloat(size ?? '');
        };

        expect(sizeOf()).toBe(27);
        expect(sizeOf('wfrp')).toBeLessThan(27);
        expect(sizeOf('wfrp')).toBeGreaterThan(18);
    });

    it('ParticipantDetails: той самий підпис, що й у медальйоні', () => {
        for (const [system, wounds] of [
            [undefined, false],
            ['wfrp', true],
        ] as const) {
            const { wrapper, me } = fakeScene({ system });

            render(
                <TooltipProvider>
                    <ParticipantDetails participant={me} />
                </TooltipProvider>,
                { wrapper }
            );
            expect(!!screen.queryByText('Рани 20 / 20')).toBe(wounds);
            expect(!!screen.queryByText('20 / 20')).toBe(!wounds);
            cleanup();
        }
    });

    it.each([
        [
            'd20',
            undefined,
            {
                prefix: null,
                chip: 'HP',
                scale: textRef('battleDm.row.scaleHp'),
                logChange: textRef('battleLog.details.hpChange'),
                buffHint: textRef('battleDm.panel.buffHint'),
                debuffHint: textRef('battleDm.panel.debuffHint'),
                revive: textRef('battleDm.revive.message'),
                edit: {
                    hint: textRef('battleDm.tools.pHp.hint'),
                    less: textRef('battleDm.row.hpMinus'),
                    more: textRef('battleDm.row.hpPlus'),
                },
            },
        ],
        [
            'wfrp',
            'wfrp',
            {
                prefix: textRef('gameTerms.stats.wounds'),
                chip: textRef('gameTerms.stats.wounds'),
                scale: textRef('battleDm.row.scaleWounds'),
                logChange: textRef('battleLog.details.woundsChange'),
                buffHint: textRef('battleDm.panel.buffHintWounds'),
                debuffHint: textRef('battleDm.panel.debuffHintWounds'),
                revive: textRef('battleDm.revive.messageWounds'),
                edit: {
                    hint: textRef('battleDm.tools.pHp.hintWounds'),
                    less: textRef('battleDm.row.woundsMinus'),
                    more: textRef('battleDm.row.woundsPlus'),
                },
                logLines: WFRP_HEALTH_LINES,
            },
        ],
    ] as const)(
        'useBattleRules: усі ролі hpLabel для %s',
        (_name, system, expected) => {
            const { wrapper } = fakeScene({ system });

            const { result } = renderHook(() => useBattleRules(), { wrapper });

            expect(Object.keys(result.current.hpLabel).sort()).toEqual(
                Object.keys(expected).sort()
            );

            for (const [role, value] of Object.entries(expected))
                expect(
                    result.current.hpLabel[role as keyof typeof expected],
                    role
                ).toEqual(value);
        }
    );
});

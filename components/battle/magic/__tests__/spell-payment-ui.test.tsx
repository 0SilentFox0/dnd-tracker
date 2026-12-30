// @vitest-environment happy-dom

import { useEffect } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { listOptions } from '@/components/ui/__tests__/radix-select';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

const lib = vi.hoisted(() => ({
    spells: [
        {
            id: 'bolt',
            name: 'Крижаний спис',
            level: 1,
            dice: 3,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: { kind: 'auto' },
        },
    ],
}));

vi.mock('@/lib/hooks/spells', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/spells')>()),
    useSpells: vi.fn(() => ({ data: undefined })),
    useSpellsByIds: vi.fn((_campaignId: string, ids: string[]) => ({
        data: lib.spells.filter((s) => ids.includes(s.id)),
    })),
}));

import '@/components/systems/registry';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useSpellBook } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

function Harness({ caster }: { caster: BattleParticipant }) {
    const book = useSpellBook(caster, {});

    useEffect(() => book.actions.open(1), []); // eslint-disable-line react-hooks/exhaustive-deps

    return <SpellBook book={book} />;
}

function markedHero(
    layer: Partial<CastLayer>,
    rules: Partial<MagicLayersRules>,
    mana = 10
) {
    const scene = fakeScene({ knownSpells: ['bolt'] });

    scene.battle.rules = {
        ...DEFAULT_RULES,
        magicLayers: { ...MAGIC_LAYERS_DEFAULTS, ...rules },
    };

    const caster: BattleParticipant = {
        ...scene.me,
        basicInfo: { ...scene.me.basicInfo, sourceType: 'character' },
        spellcasting: {
            ...scene.me.spellcasting,
            layer: {
                pay: 'mana',
                prices: MAGIC_LAYERS_DEFAULTS.prices,
                healthPrices: MAGIC_LAYERS_DEFAULTS.healthPrices,
                shortfall: 'refuse',
                top: 1,
                raise: false,
                ...layer,
            },
        },
        battleData: {
            ...scene.me.battleData,
            pools: { [MANA_KEY]: { label: '', max: mana, rest: 'long' } },
        },
    };

    return { ...scene, caster };
}

const openSpell = async () =>
    fireEvent.click(await screen.findByText('Крижаний спис'));

const chooseTargets = () =>
    screen.getByRole('button', { name: /Обрати цілі/ }) as HTMLButtonElement;

describe('spell book of a marked hero', () => {
    it('shows the reserve and the price', async () => {
        const { wrapper, caster } = markedHero({}, { payment: 'mana' });

        render(<Harness caster={caster} />, { wrapper });

        expect((await screen.findByRole('meter')).textContent).toBe(
            'Мана: 10/10'
        );
        expect(screen.getByText('Мана: 2')).toBeTruthy();
    });

    it.each([
        ['system', true],
        ['mana', false],
    ] as const)(
        'counts slots on the bookmarks only where they pay (%s)',
        async (pay, counted) => {
            const shortfall = 'health';

            const { wrapper, caster } = markedHero(
                { pay, shortfall },
                { payment: pay, shortfall }
            );

            caster.spellcasting.spellSlots = { '1': { max: 4, current: 3 } };
            render(<Harness caster={caster} />, { wrapper });
            await openSpell();

            expect(
                screen.queryByRole('button', { name: 'Перше коло, слотів 3' }) !==
                    null
            ).toBe(counted);
        }
    );

    it('says why the spell cannot be cast', async () => {
        const { wrapper, caster } = markedHero({}, { payment: 'mana' }, 1);

        render(<Harness caster={caster} />, { wrapper });
        await openSpell();

        expect(screen.getByText('Потрібно 2 (мана), є 1')).toBeTruthy();
        expect(chooseTargets().disabled).toBe(true);
    });

    it('never picks health by itself', async () => {
        const { wrapper, caster } = markedHero(
            { shortfall: 'health' },
            { payment: 'mana', shortfall: 'health' },
            1
        );

        render(<Harness caster={caster} />, { wrapper });
        await openSpell();

        expect(chooseTargets().disabled).toBe(true);

        const select = screen.getByLabelText('Оплата');

        const [health] = await listOptions(select);

        expect(health.className).toContain('text-hud-danger');
        fireEvent.click(health);

        expect(chooseTargets().disabled).toBe(false);
    });

    it('asks for the roll of the campaign', async () => {
        const { wrapper, caster } = markedHero(
            {},
            {
                payment: 'mana',
                roll: {
                    bonus: 5,
                    atLeast: 12,
                    perLevel: 1,
                    fromLevel: 1,
                    rolls: 'player',
                    onFail: { cost: 'full', effects: [] },
                },
            }
        );

        render(<Harness caster={caster} />, { wrapper });
        await openSpell();
        fireEvent.click(chooseTargets());
        fireEvent.click(screen.getByRole('button', { name: /Гоблін/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Далі · кидки' }));

        const field = screen.getByLabelText(
            'Кидок на закляття: потрібно 13+'
        );

        expect(screen.getByText('d20 + 5')).toBeTruthy();

        fireEvent.change(field, { target: { value: '9' } });
        fireEvent.change(field, { target: { value: '' } });

        expect(
            screen.getByText('Кидок на закляття кине сервер')
        ).toBeTruthy();
    });
});

describe('creature mana', () => {
    it.each([
        ['its owner', 'u', true],
        ['another player', 'u2', false],
    ])('%s', (_, controlledBy, sees) => {
        const scene = fakeScene();

        scene.battle.rules = {
            ...DEFAULT_RULES,
            magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: 'mana' },
        };

        render(
            <TooltipProvider>
                <ParticipantDetails
                    participant={{
                        ...scene.gob,
                        basicInfo: { ...scene.gob.basicInfo, controlledBy },
                        spellcasting: {
                            ...scene.gob.spellcasting,
                            spellSlots: { universal: { max: 3, current: 2 } },
                        },
                    }}
                />
            </TooltipProvider>,
            { wrapper: scene.wrapper }
        );

        expect(screen.queryByText('Мана: 67%') !== null).toBe(sees);
    });
});

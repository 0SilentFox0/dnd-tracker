// @vitest-environment happy-dom
import { useEffect } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const lib = vi.hoisted(() => {
    const spell = (id: string, targeting: object, magic: object = {}) => ({
        id,
        name: id,
        level: 0,
        dice: 0,
        cost: 'action',
        targeting,
        resolution: { kind: 'auto' },
        casting: {
            magic: {
                kind: 'arcane',
                cn: 0,
                overcast: 'dice',
                missile: true,
                ...magic,
            },
        },
    });

    return {
        spells: [
            spell('Dart', { kind: 'enemy', range: 30 }),
            spell('Blast', {
                kind: 'template',
                shape: 'circle',
                size: 10,
                side: 'enemy',
                maxTargets: 10,
                range: 30,
            }),
            spell(
                'Bless',
                { kind: 'enemy', range: 30 },
                { kind: 'blessing', missile: false }
            ),
            spell('Ward', { kind: 'self' }),
        ],
    };
});

vi.mock('@/lib/hooks/spells', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/spells')>()),
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: lib.spells }),
    usePrefetchSpellsByIds: () => undefined,
}));

import '@/components/systems/registry';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { useSpellBook } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const MAP = { cols: 30, rows: 30, background: null, opacity: 0.3 };

type Book = ReturnType<typeof useSpellBook>;

function setup({ map = true, free = false } = {}) {
    const { wrapper: Wrapper, value, me, gob } = fakeScene({
        ...(map && { map: MAP }),
        system: 'wfrp',
        knownSpells: lib.spells.map((s) => s.id),
    });

    const base = caster({ base: { int: 60, wp: 60 } });

    const put = (p: BattleParticipant, x: number) => ({
        ...p,
        battleData: {
            ...p.battleData,
            ...(map && { position: { x, y: 0 } }),
        },
    });

    const foe = (id: string, x: number) =>
        put({ ...gob, basicInfo: { ...gob.basicInfo, id, name: id } }, x);

    const wizard = put(
        { ...base, basicInfo: me.basicInfo, spellcasting: me.spellcasting },
        0
    );

    value.battle = {
        ...value.battle,
        rules: canon,
        initiativeOrder: [
            wizard,
            foe('near', 2),
            foe('next', 3),
            foe('far', 9),
        ],
    };

    const latest = vi.fn<(b: Book) => void>();

    const book = () => latest.mock.lastCall?.[0] as Book;

    function Host() {
        const live = useSpellBook(wizard, { allSpells: free });

        useEffect(() => latest(live));

        return <SpellBook book={live} />;
    }

    render(
        <Wrapper>
            <Host />
        </Wrapper>
    );

    const pickOnMap = (id: string) =>
        act(() =>
            vi
                .mocked(value.intents.setMapPick)
                .mock.calls.findLast(([p]) => p)?.[0]
                ?.onPick(id)
        );

    return {
        book,
        sent: () => vi.mocked(value.actions.castSpell.mutateAsync).mock.lastCall?.[0],
        pickOnMap,
        aim: () =>
            vi
                .mocked(value.intents.setMapAim)
                .mock.calls.findLast(([a]) => a)?.[0],
        open(name: string) {
            act(() => {
                book().actions.open(0);
            });
            act(() => {
                book().actions.pick(
                    lib.spells.find((s) => s.id === name) as never
                );
            });
        },
    };
}

const press = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));

const roll = (book: Book) =>
    act(() => book.actions.setCastRoll(5));

const applied = async (sent: () => unknown, ids: string[], overcast: object) =>
    waitFor(() =>
        expect(sent()).toMatchObject({
            targetIds: ids,
            system: { data: { overcast } },
        })
    );

describe('the aim follows the declared overcast', () => {
    afterEach(cleanup);

    it('declared with the roll: the aim asks for the second target and both are sent', async () => {
        const { book, sent, open, pickOnMap } = setup();

        open('Dart');
        press('Обрати цілі');
        pickOnMap('near');

        expect(book().state.step).toBe('rolls');

        press('Більше: Цілі');
        roll(book());

        expect(
            screen.queryByRole('button', { name: 'Далі · підсумок' })
        ).toBeNull();
        press('Обрати цілі');

        expect(
            screen.getByText('Оберіть цілі на карті · 1/2')
        ).toBeTruthy();

        pickOnMap('next');
        expect(book().state.targetIds).toEqual(['near', 'next']);

        press('Далі · підсумок');
        press('Застосувати');

        await applied(sent, ['near', 'next'], { targets: 1 });
    });

    it('declared on the page of the spell: the first aim already takes two', async () => {
        const { book, sent, open, pickOnMap } = setup();

        open('Dart');
        press('Більше: Цілі');
        press('Обрати цілі');
        pickOnMap('near');

        expect(book().state.step).toBe('targets');

        pickOnMap('next');
        press('Далі · кидки');
        roll(book());
        press('Далі · підсумок');
        press('Застосувати');

        await applied(sent, ['near', 'next'], { targets: 1 });
    });

    it('a target beyond the range becomes legal with Range', async () => {
        const { book, sent, open, pickOnMap } = setup();

        const far = () =>
            book().view.targets.find(
                (t) => t.basicInfo.id === 'far'
            ) as BattleParticipant;

        open('Dart');
        press('Обрати цілі');
        expect(book().view.inRange(far())).toBe(false);
        pickOnMap('far');
        expect(book().state.targetIds).toEqual([]);

        act(() => book().actions.back());
        press('Більше: Дальність');
        press('Обрати цілі');
        expect(book().view.inRange(far())).toBe(true);
        pickOnMap('far');
        roll(book());
        press('Далі · підсумок');
        press('Застосувати');

        await applied(sent, ['far'], { range: 1 });
    });

    it('Range taken back lets the far target go', () => {
        const { book, open, pickOnMap } = setup();

        open('Dart');
        press('Більше: Дальність');
        press('Обрати цілі');
        pickOnMap('far');
        press('Менше: Дальність');

        expect(book().state.targetIds).toEqual([]);

        roll(book());
        press('Обрати цілі');
        expect(book().state.step).toBe('targets');
    });

    it('an area is aimed at its declared size', () => {
        const { aim, open } = setup();

        open('Blast');

        for (let i = 0; i < 3; i++) press('Більше: Площа');

        press('Навести на карті');

        expect(aim()?.template).toMatchObject({ size: 20 });
    });

    it('a blessing asks for its extra target too', () => {
        const { book, open, pickOnMap } = setup();

        open('Bless');
        press('Більше: Цілі');
        press('Обрати цілі');
        pickOnMap('near');
        pickOnMap('next');

        expect(book().state.targetIds).toEqual(['near', 'next']);
    });

    it('without a map the list takes two and counts them', () => {
        const { book, open } = setup({ map: false });

        open('Dart');
        press('Більше: Цілі');
        press('Обрати цілі');

        const dialog = within(screen.getByRole('dialog'));

        fireEvent.click(dialog.getByRole('button', { name: /near/ }));
        fireEvent.click(dialog.getByRole('button', { name: /next/ }));

        expect(book().state.targetIds).toEqual(['near', 'next']);
        expect(dialog.getByText(/2\/2/)).toBeTruthy();
    });

    it('another spell starts without the overcast of the last one', () => {
        const { book, open } = setup();

        open('Dart');
        press('Більше: Цілі');
        expect(book().state.pick?.maxTargets).toBe(2);
        open('Dart');

        expect(book().state.pick?.maxTargets).toBeUndefined();
    });

    it('a cast without a test declares nothing', () => {
        const { open } = setup({ free: true });

        open('Dart');

        expect(
            screen.queryByRole('button', { name: 'Більше: Цілі' })
        ).toBeNull();
    });
});

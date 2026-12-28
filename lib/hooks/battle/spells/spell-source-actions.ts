import type { SpellBookActionsContext } from '@/lib/hooks/battle/spells/spell-actions-types';
import { defaultSource, slotOptions } from '@/lib/utils/battle/flows';
import type { BookSpell } from '@/types/content/spells';

/** Which spell is cast and what pays for it: a slot, a grant or the level of a grant */
export function spellSourceActions({
    caster,
    selected,
    flow: { state, dispatch },
    scene,
    source: { grantsOf, canSlot, slotChoices, selectedGrant },
    build,
    bypassReserve,
}: SpellBookActionsContext) {
    const pick = (s: BookSpell) => {
        const slots =
            !bypassReserve && canSlot(s)
                ? slotOptions(
                      caster,
                      s.level,
                      scene.battle.rules,
                      s.id,
                      s.casting
                  )
                : [];

        const { grant, slot } = defaultSource(caster, grantsOf(s), {
            slots,
            spellLevel: s.level,
        });

        dispatch({
            type: 'PICK',
            pick: build(s, {
                castLevel: grant?.castLevel ?? slot?.castLevel,
                test: !grant,
            }),
            ...(slot && { slotKey: slot.key }),
            ...(grant?.key && { grantKey: grant.key }),
            ...(grant?.upcast &&
                grant.castLevel !== undefined && {
                    castLevel: grant.castLevel,
                }),
        });
    };

    const setSlot = (key: string) => {
        const option = selected && slotChoices.find((o) => o.key === key);

        if (selected && option)
            dispatch({
                type: 'SET_SLOT',
                slotKey: key,
                pick: build(selected, {
                    castLevel: option.castLevel,
                    system: state.castSystem,
                }),
            });
    };

    const setSource = (value: string) => {
        if (!selected) return;

        if (value.startsWith('slot:'))
            return setSlot(value.slice('slot:'.length));

        const grant = grantsOf(selected).find(
            (g) => g.key === value.slice('grant:'.length)
        );

        if (grant?.key)
            dispatch({
                type: 'SET_GRANT',
                grantKey: grant.key,
                pick: build(selected, {
                    castLevel: grant.castLevel,
                    test: false,
                }),
                ...(grant.upcast &&
                    grant.castLevel !== undefined && {
                        castLevel: grant.castLevel,
                    }),
            });
    };

    const setCastLevel = (castLevel: number) => {
        if (selected && selectedGrant)
            dispatch({
                type: 'SET_CAST_LEVEL',
                castLevel,
                pick: build(selected, { castLevel, test: false }),
            });
    };

    return { pick, setSlot, setSource, setCastLevel };
}

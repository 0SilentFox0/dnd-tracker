import { boundAbilityOf, withBoundAbility } from './bound-ability';
import { grantKey } from './grant-key';

import { isSkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { isChoiceOpen } from '@/systems/d20/rules/choices/count';
import { applyClassScale, type ScaleContext } from '@/systems/d20/rules/classes/scale';
import type { Choice, ChoiceOption, ChoiceOwner, FeatData } from '@/systems/d20/types/choices';
import type { ChoiceSelections } from '@/systems/d20/types/selections';
import type { Ability, AbilitySource } from '@/types/abilities';
import type { ChoicePick, Picks } from '@/types/characters/picks';
import type { TextRef } from '@/types/text';
import type { LogLine } from '@/types/text';

type BoundAbility = ReturnType<typeof boundAbilityOf>;

export interface SelectionRun {
    out: ChoiceSelections;
    level: number;
    featsById: Readonly<Record<string, FeatData>>;
}

export interface OwnerCtx {
    owner: ChoiceOwner;
    level: number;
    name: string;
    from: (choice: Choice) => TextRef;
    sourceFor: (choice: Choice, option: ChoiceOption) => AbilitySource;
    spellOrigin: TextRef;
    scale?: ScaleContext;
    path: string;
    sourceKey: string;
}

export const spellOrigin = (
    kind: 'lineage' | 'feat' | 'race' | 'background' | 'class',
    name: string
): TextRef => ({
    message: `characterProfile.sheet.spellOrigin.${kind}`,
    params: { name },
});

const prefixed = (abilities: Ability[], prefix: string): Ability[] =>
    abilities.map((a) => ({ ...a, id: `${prefix}.${a.id}` }));

const optionAbilities = (
    choice: Choice,
    option: ChoiceOption,
    ctx: OwnerCtx,
    bound: BoundAbility
): Ability[] => {
    const abilities = prefixed(
        withBoundAbility(option.abilities, bound),
        `${ctx.path}.${choice.id}.${option.id}`
    );

    return ctx.scale ? applyClassScale(abilities, ctx.scale) : abilities;
};

function takeOptionSpells(
    { out, level }: SelectionRun,
    choice: Choice,
    option: ChoiceOption,
    ctx: OwnerCtx
) {
    for (const s of option.spells ?? []) {
        if (s.level > level) continue;

        const origin: TextRef = choice.lineage
            ? spellOrigin('lineage', option.name)
            : { message: `${ctx.name}: ${option.name}` };

        const label: LogLine = choice.lineage ? origin : origin.message;

        out.spells.push({ spellId: s.spellId, label, source: origin });

        if (!s.grant || s.grant.via === 'slotOrGrant')
            out.slotSpells.push(s.spellId);

        if (s.grant)
            out.spellGrants.push({
                spellId: s.spellId,
                label,
                sourceKey: grantKey(
                    ctx.sourceKey,
                    choice.id,
                    option.id,
                    s.spellId
                ),
                grantPolicy: s.grant,
            });
    }
}

function takeOptions(
    run: SelectionRun,
    choice: Choice,
    picks: ChoicePick[],
    ctx: OwnerCtx,
    bound: BoundAbility
) {
    const { out } = run;

    const picked = picks.flatMap(
        (p) => choice.options?.find((o) => o.id === p.id) ?? []
    );

    if (picked.length === 0) return;

    out.options.push({
        owner: ctx.name,
        label: choice.label,
        names: picked.map((o) => o.name),
    });

    if (choice.lineage) out.lineage = picked[0].name;

    for (const o of picked) {
        if (o.abilities.length > 0)
            out.groups.push({
                source: ctx.sourceFor(choice, o),
                abilities: optionAbilities(choice, o, ctx, bound),
            });

        takeOptionSpells(run, choice, o, ctx);
    }
}

function takeFeatPicks(
    run: SelectionRun,
    choice: Choice,
    picks: ChoicePick[],
    ctx: OwnerCtx,
    bound: BoundAbility
) {
    picks.forEach((p, i) => {
        const option = choice.options?.find((o) => o.id === p.id);

        if (option) {
            takeOptions(run, choice, [p], ctx, bound);

            return takeChoices(run, option.choices ?? [], p.picks ?? {}, {
                ...ctx,
                path: `${ctx.path}.${choice.id}.${option.id}`,
                sourceKey: `${ctx.sourceKey}:${option.id}`,
            });
        }

        const feat = run.featsById[p.id];

        if (feat)
            takeFeat(run, feat, p.picks ?? {}, {
                from: ctx.from(choice),
                key: `${ctx.path}.${choice.id}.${i}`,
            });
    });
}

function takeSpellPicks(
    { out }: SelectionRun,
    choice: Choice,
    picks: ChoicePick[],
    ctx: OwnerCtx,
    bound: BoundAbility
) {
    const selected = picks.map((p) => ({
        spellId: p.id,
        label: ctx.spellOrigin,
        source: ctx.spellOrigin,
    }));

    out.spells.push(...selected);

    if (choice.castWithBound && typeof bound === 'string')
        for (const s of selected) out.spellAbility[s.spellId] = bound;

    const { grant } = choice;

    if (!grant || grant.via === 'slotOrGrant')
        out.slotSpells.push(...selected.map((s) => s.spellId));

    if (grant)
        out.spellGrants.push(
            ...selected.map((s) => ({
                spellId: s.spellId,
                label: s.label,
                sourceKey: grantKey(
                    ctx.sourceKey,
                    choice.id,
                    undefined,
                    s.spellId
                ),
                grantPolicy: grant,
            }))
        );
}

export function takeChoices(
    run: SelectionRun,
    defs: readonly Choice[],
    picks: Picks,
    ctx: OwnerCtx
) {
    const bound = boundAbilityOf(defs, picks);

    for (const choice of defs) {
        if (!isChoiceOpen(choice, ctx.level, ctx.owner)) continue;

        const list = picks[choice.id] ?? [];

        if (choice.kind === 'option')
            takeOptions(run, choice, list, ctx, bound);

        if (choice.kind === 'feat')
            takeFeatPicks(run, choice, list, ctx, bound);

        if (choice.kind === 'skill' || choice.kind === 'expertise')
            run.out[choice.kind === 'skill' ? 'skills' : 'expertise'].push(
                ...list.map((p) => p.id).filter(isSkillKey)
            );

        if (choice.kind === 'spell')
            takeSpellPicks(run, choice, list, ctx, bound);
    }
}

export function takeFeat(
    run: SelectionRun,
    feat: FeatData,
    picks: Picks,
    {
        from,
        key,
        sourceKey = `feat:${feat.id}`,
    }: { from: TextRef; key: string; sourceKey?: string }
) {
    const { out } = run;

    const source: AbilitySource = {
        type: 'feat',
        id: feat.id,
        name: feat.name,
        icon: feat.icon,
    };

    out.feats.push({ key, feat, picks, from });

    if (feat.abilities.length > 0)
        out.groups.push({
            source,
            abilities: prefixed(
                withBoundAbility(
                    feat.abilities,
                    boundAbilityOf(feat.choices, picks)
                ),
                key
            ),
        });

    takeChoices(run, feat.choices, picks, {
        owner: 'feat',
        level: run.level,
        name: feat.name,
        from: () => ({ message: feat.name }),
        sourceFor: (_c, o) => ({
            ...source,
            name: `${feat.name}: ${o.name}`,
        }),
        spellOrigin: spellOrigin('feat', feat.name),
        path: key,
        sourceKey,
    });
}

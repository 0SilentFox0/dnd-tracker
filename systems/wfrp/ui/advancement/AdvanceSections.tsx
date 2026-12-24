'use client';

import { useTranslations } from 'next-intl';

import { AdvanceRow, TILE_GRID } from './AdvanceRow';
import { NewSkillPicker } from './NewSkillPicker';
import type { AdvanceView } from './useAdvanceView';

import { HudSection } from '@/components/hud/form';
import { type AdvancePrice, useAdvance } from '@/systems/wfrp/hooks/careers';
import {
    advanceCost,
    type advancementFor,
} from '@/systems/wfrp/rules/advancement';
import { value } from '@/systems/wfrp/rules/characteristics';
import {
    CHARACTERISTIC_KEYS,
    type Characteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import { skillAdvanceKey, skillDef } from '@/systems/wfrp/rules/skills/catalog';
import { skillLabel } from '@/systems/wfrp/ui/skill-label';

export interface AdvanceSectionsCtx {
    /** As stored: what the prices count from */
    c: Characteristics;
    /** With the modifiers of the groups */
    current: Characteristics;
    price(
        kind: 'characteristic' | 'skill' | 'talent',
        key: string,
        base: number | null
    ): AdvancePrice;
    available: number;
    pending: boolean;
    buy: ReturnType<typeof useAdvance>['buy'];
    advancement: ReturnType<typeof advancementFor>;
    step: number;
    view: AdvanceView;
}

export function AdvanceCharacteristics({ ctx }: { ctx: AdvanceSectionsCtx }) {
    const t = useTranslations('wfrpAdvancement.ui');

    const tc = useTranslations('gameTerms.characteristics');

    const { c, current, price, available, pending, buy, advancement, step, view } =
        ctx;

    return (
        <HudSection title={t('characteristics')}>
            <ul className={TILE_GRID}>
                {CHARACTERISTIC_KEYS.map((key) => {
                    const label = tc(`${key}.label`);

                    const rowPrice = price(
                        'characteristic',
                        key,
                        advanceCost(
                            'characteristic',
                            c.advances[key],
                            advancement,
                            step
                        )
                    );

                    const count = Math.floor(c.advances[key] / step);

                    if (
                        !view.keep(
                            {
                                texts: [label, tc(`${key}.short`)],
                                bought: count > 0,
                                ...rowPrice,
                            },
                            available
                        )
                    )
                        return null;

                    return (
                        <AdvanceRow
                            key={key}
                            label={label}
                            value={value(current, key)}
                            hint={t('advances', { count })}
                            price={rowPrice}
                            available={available}
                            pending={pending}
                            onBuy={() =>
                                void buy({ kind: 'characteristic', key })
                            }
                        />
                    );
                })}
            </ul>
        </HudSection>
    );
}

export function AdvanceSkills({
    ctx,
    skillRows,
}: {
    ctx: AdvanceSectionsCtx;
    skillRows: { key: string; spec?: string }[];
}) {
    const t = useTranslations('wfrpAdvancement.ui');

    const tg = useTranslations('gameTerms');

    const { c, price, available, pending, buy, advancement, step, view } = ctx;

    const skillCost = (key: string) =>
        price(
            'skill',
            key,
            advanceCost('skill', c.skillAdvances[key] ?? 0, advancement, step)
        );

    const tc = useTranslations('gameTerms.characteristics');

    const rows = skillRows
        .map((s) => {
            const key = skillAdvanceKey(s.key, s.spec);

            const label = skillLabel(tg, s.key, s.spec);

            const def = skillDef(s.key);

            const rowPrice = skillCost(key);

            const advances = c.skillAdvances[key] ?? 0;

            return {
                key,
                label,
                advances,
                price: rowPrice,
                kind: def?.kind ?? 'advanced',
                characteristic: def?.characteristic ?? null,
                texts: [label],
                bought: advances > 0,
                ...rowPrice,
            };
        })
        .filter((r) => view.keep(r, available));

    const groupOf = (r: (typeof rows)[number]) =>
        view.group === 'kind'
            ? { id: r.kind, title: t(`kinds.${r.kind}`) }
            : view.group === 'characteristic' && r.characteristic
              ? {
                    id: r.characteristic,
                    title: tc(`${r.characteristic}.label`),
                }
              : { id: '', title: '' };

    const groups = new Map<string, { title: string; items: typeof rows }>();

    for (const r of rows) {
        const g = groupOf(r);

        const entry = groups.get(g.id) ?? { title: g.title, items: [] };

        entry.items.push(r);
        groups.set(g.id, entry);
    }

    return (
        <HudSection title={t('skills')}>
            <div className="space-y-4">
                {rows.length === 0 && (
                    <p className="text-sm text-hud-muted">{t('noMatches')}</p>
                )}
                {[...groups.entries()].map(([id, g]) => (
                    <div key={id}>
                        {g.title && (
                            <h3 className="hud-label mb-1">
                                {g.title}
                                <span className="ml-2 tabular-nums">
                                    {g.items.length}
                                </span>
                            </h3>
                        )}
                        <ul className={TILE_GRID}>
                            {g.items.map((r) => (
                                <AdvanceRow
                                    key={r.key}
                                    label={r.label}
                                    value={r.advances}
                                    price={r.price}
                                    available={available}
                                    pending={pending}
                                    onBuy={() =>
                                        void buy({ kind: 'skill', key: r.key })
                                    }
                                />
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <NewSkillPicker
                cost={(key) => skillCost(key).cost}
                available={available}
                pending={pending}
                onBuy={(key) => void buy({ kind: 'skill', key })}
            />
        </HudSection>
    );
}

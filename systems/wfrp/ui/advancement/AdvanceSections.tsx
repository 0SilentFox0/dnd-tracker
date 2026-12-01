'use client';

import { useTranslations } from 'next-intl';

import { AdvanceRow, TILE_GRID } from './AdvanceRow';
import { NewSkillPicker } from './NewSkillPicker';

import { HudSection } from '@/components/hud/form';
import { useAdvance } from '@/systems/wfrp/hooks';
import {
    advanceCost,
    type advancementFor,
    type careerPrice,
} from '@/systems/wfrp/rules/advancement';
import { value } from '@/systems/wfrp/rules/characteristics';
import {
    CHARACTERISTIC_KEYS,
    type readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import { skillAdvanceKey } from '@/systems/wfrp/rules/skills/catalog';
import { skillLabel } from '@/systems/wfrp/ui/skill-label';

type Price = ReturnType<typeof careerPrice> | { cost: null; outOfCareer: null };

export interface AdvanceSectionsCtx {
    c: ReturnType<typeof readCharacteristics>;
    price(
        kind: 'characteristic' | 'skill' | 'talent',
        key: string,
        base: number | null
    ): Price;
    available: number;
    pending: boolean;
    buy: ReturnType<typeof useAdvance>['buy'];
    advancement: ReturnType<typeof advancementFor>;
    step: number;
}

export function AdvanceCharacteristics({ ctx }: { ctx: AdvanceSectionsCtx }) {
    const t = useTranslations('wfrpAdvancement.ui');

    const tc = useTranslations('gameTerms.characteristics');

    const { c, price, available, pending, buy, advancement, step } = ctx;

    return (
        <HudSection title={t('characteristics')}>
            <ul className={TILE_GRID}>
                {CHARACTERISTIC_KEYS.map((key) => (
                    <AdvanceRow
                        key={key}
                        label={tc(`${key}.label`)}
                        value={value(c, key)}
                        hint={t('advances', {
                            count: Math.floor(c.advances[key] / step),
                        })}
                        price={price(
                            'characteristic',
                            key,
                            advanceCost(
                                'characteristic',
                                c.advances[key],
                                advancement,
                                step
                            )
                        )}
                        available={available}
                        pending={pending}
                        onBuy={() => void buy({ kind: 'characteristic', key })}
                    />
                ))}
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

    const { c, price, available, pending, buy, advancement, step } = ctx;

    const skillCost = (key: string) =>
        price(
            'skill',
            key,
            advanceCost('skill', c.skillAdvances[key] ?? 0, advancement, step)
        );

    return (
        <HudSection title={t('skills')}>
            <ul className={TILE_GRID}>
                {skillRows.map((s) => {
                    const key = skillAdvanceKey(s.key, s.spec);

                    return (
                        <AdvanceRow
                            key={key}
                            label={skillLabel(tg, s.key, s.spec)}
                            value={c.skillAdvances[key] ?? 0}
                            price={skillCost(key)}
                            available={available}
                            pending={pending}
                            onBuy={() => void buy({ kind: 'skill', key })}
                        />
                    );
                })}
            </ul>
            <NewSkillPicker
                cost={(key) => skillCost(key).cost}
                available={available}
                pending={pending}
                onBuy={(key) => void buy({ kind: 'skill', key })}
            />
        </HudSection>
    );
}

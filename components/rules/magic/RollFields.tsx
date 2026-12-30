'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { NumberField } from '../NumberField';

import { LoadingState } from '@/components/common/states';
import { HudSegmented } from '@/components/hud';
import { DraftInput } from '@/components/ui/draft-input';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';

const FailEffects = dynamic(
    () => import('./FailEffects').then((m) => m.FailEffects),
    { loading: () => <LoadingState /> }
);

type Roll = NonNullable<MagicLayersRules['roll']>;

const NEW_ROLL: Roll = {
    bonus: 'spellAttack',
    atLeast: 10,
    perLevel: 1,
    fromLevel: 1,
    rolls: 'player',
    onFail: { cost: 'full', effects: [] },
};

const bonusKind = (bonus: Roll['bonus']) =>
    bonus === 'spellAttack'
        ? 'spellAttack'
        : typeof bonus === 'number'
          ? 'number'
          : 'formula';

function BonusFields({
    bonus,
    onChange,
}: {
    bonus: Roll['bonus'];
    onChange: (patch: Pick<Roll, 'bonus'>) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const bonusLabels = {
        spellAttack: t('bonusSpellAttack'),
        number: t('bonusNumber'),
        formula: t('formula'),
    };

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-hud-ink">{t('rollBonus')}</p>
                <div className="flex gap-2">
                    <SelectField
                        aria-label={t('rollBonus')}
                        className="w-52"
                        value={bonusKind(bonus)}
                        options={(
                            [
                                'spellAttack',
                                'number',
                                'formula',
                            ] as const
                        ).map((value) => ({
                            value,
                            label: bonusLabels[value],
                        }))}
                        onValueChange={(kind) =>
                            onChange({
                                bonus:
                                    kind === 'spellAttack'
                                        ? 'spellAttack'
                                        : kind === 'number'
                                          ? 0
                                          : { formula: 'hero_level' },
                            })
                        }
                    />
                    {typeof bonus === 'object' && (
                        <DraftInput
                            aria-label={t('formula')}
                            className="w-44"
                            value={bonus.formula}
                            onChange={(formula) =>
                                onChange({ bonus: { formula } })
                            }
                        />
                    )}
                </div>
            </div>
            {typeof bonus === 'number' && (
                <NumberField
                    label={t('bonusNumber')}
                    value={bonus}
                    range={[-20, 30]}
                    onCommit={(bonus) => onChange({ bonus })}
                />
            )}
        </>
    );
}

function FailFields({
    campaignId,
    onFail,
    onChange,
}: {
    campaignId: string;
    onFail: Roll['onFail'];
    onChange: (onFail: Roll['onFail']) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    return (
        <fieldset className="space-y-2">
            <legend className="hud-sc text-sm text-hud-soft">
                {t('onFail')}
            </legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-hud-ink">{t('failCost')}</p>
                <SelectField
                    aria-label={t('failCost')}
                    className="w-44"
                    value={onFail.cost}
                    options={[
                        { value: 'full', label: t('costFull') },
                        { value: 'half', label: t('costHalf') },
                        { value: 'none', label: t('costNone') },
                    ]}
                    onValueChange={(cost) =>
                        onChange({
...onFail,
cost: cost as Roll['onFail']['cost'],
})
                    }
                />
            </div>
            {onFail.cost === 'half' && (
                <p className="text-sm text-hud-muted">
                    {t('halfNote')}
                </p>
            )}
            <FailEffects
                campaignId={campaignId}
                effects={onFail.effects}
                onChange={(effects) =>
                    onChange({ ...onFail, effects })
                }
            />
        </fieldset>
    );
}

export function RollFields({
    campaignId,
    roll,
    onChange,
    ranks,
}: {
    ranks: number;
    campaignId: string;
    roll: Roll | null;
    onChange: (roll: Roll | null) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const set = (patch: Partial<Roll>) =>
        roll && onChange({ ...roll, ...patch });

    return (
        <div className="space-y-3">
            <SwitchField
                id="rules-magic-roll"
                label={t('rollEnabled')}
                checked={!!roll}
                onCheckedChange={(on) => onChange(on ? NEW_ROLL : null)}
            />
            {roll && (
                <>
                    <BonusFields bonus={roll.bonus} onChange={set} />
                    <NumberField
                        label={t('atLeast')}
                        value={roll.atLeast}
                        range={[1, 60]}
                        onCommit={(atLeast) => set({ atLeast })}
                    />
                    <NumberField
                        label={t('perLevel')}
                        value={roll.perLevel}
                        range={[0, 10]}
                        onCommit={(perLevel) => set({ perLevel })}
                    />
                    <NumberField
                        label={t('fromLevel')}
                        value={roll.fromLevel}
                        range={[1, ranks]}
                        onCommit={(fromLevel) => set({ fromLevel })}
                    />
                    <div className="space-y-1">
                        <p className="text-sm text-hud-muted">{t('rolls')}</p>
                        <HudSegmented
                            id="rules-magic-rolls"
                            label={t('rolls')}
                            value={roll.rolls}
                            options={[
                                { value: 'player', label: t('rollsPlayer') },
                                { value: 'auto', label: t('rollsAuto') },
                            ]}
                            onValueChange={(rolls) => set({ rolls })}
                        />
                    </div>
                    <FailFields
                        campaignId={campaignId}
                        onFail={roll.onFail}
                        onChange={(onFail) => set({ onFail })}
                    />
                </>
            )}
        </div>
    );
}

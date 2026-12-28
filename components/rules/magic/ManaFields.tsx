'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { DraftInput } from '@/components/ui/draft-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { SCALE_COLORS } from '@/lib/utils/rules/scales/constants';

type Mana = MagicLayersRules['mana'];

export function ManaFields({
    campaignId,
    mana,
    onChange,
    defaultMax,
}: {
    campaignId: string;
    mana: Mana;
    /** Set where there is no slot table: the maximum is a formula and this is the one in force */
    defaultMax?: string;
    onChange: (mana: Mana) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const tc = useTranslations('rulesBuilder.scales.editor');

    const ta = useTranslations('abilities.fields');

    const { variables } = useAbilityComposition(campaignId);

    const set = (patch: Partial<Mana>) => onChange({ ...mana, ...patch });

    const formula = mana.max === 'slots' ? defaultMax : mana.max.formula;

    return (
        <div className="space-y-3">
            <div className="space-y-1">
                <Label htmlFor="rules-magic-mana-name">{t('manaName')}</Label>
                <Input
                    id="rules-magic-mana-name"
                    maxLength={40}
                    value={mana.name}
                    placeholder={t('manaDefaultName')}
                    onChange={(e) => set({ name: e.target.value })}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('manaColor')}</p>
                <HudSegmented
                    id="rules-magic-mana-color"
                    label={t('manaColor')}
                    value={mana.color}
                    options={SCALE_COLORS.map((color, i) => ({
                        value: color,
                        label: tc('colorOption', { n: i + 1 }),
                        icon: (
                            <span
                                className="block size-4 rounded-full"
                                style={{ backgroundColor: color }}
                            />
                        ),
                    }))}
                    onValueChange={(color) => set({ color })}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('manaView')}</p>
                <HudSegmented
                    id="rules-magic-mana-view"
                    label={t('manaView')}
                    value={mana.view}
                    options={[
                        { value: 'bar', label: t('viewBar') },
                        { value: 'pips', label: t('viewPips') },
                    ]}
                    onValueChange={(view) => set({ view })}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('manaMax')}</p>
                {!defaultMax && (
                    <HudSegmented
                        id="rules-magic-mana-max"
                        label={t('manaMax')}
                        value={mana.max === 'slots' ? 'slots' : 'formula'}
                        options={[
                            { value: 'slots', label: t('maxSlots') },
                            { value: 'formula', label: t('maxFormula') },
                        ]}
                        onValueChange={(mode) =>
                            set({
                                max:
                                    mode === 'slots'
                                        ? 'slots'
                                        : { formula: 'hero_level * 2' },
                            })
                        }
                    />
                )}
                {formula !== undefined && (
                    <>
                        <DraftInput
                            aria-label={t('formula')}
                            aria-invalid={!formula.trim() || undefined}
                            value={formula}
                            onChange={(formula) => set({ max: { formula } })}
                        />
                        <p className="text-xs text-hud-muted">
                            {ta('variables', { list: variables.join(', ') })}
                        </p>
                    </>
                )}
            </div>
        </div>
    );
}

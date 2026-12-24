'use client';

import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import type { RaceFormPartProps } from '@/components/systems/types';
import { Input } from '@/components/ui/input';

const SLOT_LEVELS = [1, 2, 3, 4, 5];

export function RaceSpellSlots({ form: { data, set } }: RaceFormPartProps) {
    const t = useTranslations('races');

    const setSlots = (level: number, slots: number) =>
        set((prev) => {
            const current = prev.spellSlotProgression ?? [];

            const next = { level, slots };

            return {
                ...prev,
                spellSlotProgression: current.some((p) => p.level === level)
                    ? current.map((p) => (p.level === level ? next : p))
                    : [...current, next],
            };
        });

    return (
        <HudSection
            title={t('form.slotsTitle')}
            className="space-y-2"
            panel
        >
            <p className="text-xs text-muted-foreground">
                {t('form.slotsHint')}
            </p>
            <div className="rounded-lg border p-4">
                <div className="mb-2 flex flex-wrap justify-between gap-x-4 border-b pb-2 text-sm font-semibold">
                    <div>{t('form.spellSlots.magicLevel')}</div>
                    <div>{t('form.spellSlots.maxSlots')}</div>
                </div>
                <p className="mb-2 text-xs text-muted-foreground">
                    {t('form.spellSlots.hint')}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {SLOT_LEVELS.map((level) => (
                        <div key={level} className="space-y-1">
                            <div className="text-xs leading-tight">
                                {t('form.spellSlots.level', { level })}
                            </div>
                            <Input
                                type="number"
                                min={0}
                                value={
                                    data.spellSlotProgression?.find(
                                        (p) => p.level === level
                                    )?.slots ?? 0
                                }
                                onChange={(e) =>
                                    setSlots(
                                        level,
                                        Math.max(
                                            0,
                                            parseInt(e.target.value, 10) || 0
                                        )
                                    )
                                }
                            />
                        </div>
                    ))}
                </div>
            </div>
        </HudSection>
    );
}

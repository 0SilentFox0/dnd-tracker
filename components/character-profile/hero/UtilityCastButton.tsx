'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { spellLevelRoman } from '@/lib/constants/spells';
import { useUtilityCast } from '@/lib/hooks/characters';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/spells';

export function UtilityCastButton({ spell }: { spell: BookSpell }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.spellBook');

    const { cast, isPending } = useUtilityCast(campaignId, characterId);

    const [picked, setPicked] = useState(String(spell.level));

    const [ritual, setRitual] = useState(false);

    const levels = sheet.slots
        .filter((s) => s.level >= spell.level && s.current > 0)
        .map((s) => s.level);

    const level = levels.includes(Number(picked))
        ? picked
        : String(levels[0] ?? spell.level);

    const picksLevel = spell.level > 0 && !ritual && levels.length > 0;

    if (!isUtilitySpell(spell) || !(sheet.viewer.isOwner || sheet.viewer.isDM))
        return null;

    return (
        <div className="mt-3 flex flex-wrap items-center gap-3">
            {picksLevel && (
                <SelectField
                    aria-label={t('castLevel')}
                    value={level}
                    onValueChange={setPicked}
                    options={levels.map((l) => ({
                        value: String(l),
                        label: spellLevelRoman(l),
                    }))}
                />
            )}
            {spell.ritual && (
                <Label className="flex items-center gap-2 text-sm">
                    <Checkbox
                        checked={ritual}
                        onCheckedChange={(v) => setRitual(v === true)}
                    />
                    {t('castRitual')}
                </Label>
            )}
            <Button
                type="button"
                disabled={isPending}
                onClick={() =>
                    cast({
                        spellId: spell.id,
                        ...(ritual
                            ? { ritual: true as const }
                            : picksLevel && { castLevel: Number(level) }),
                    })
                }
            >
                {t('cast')}
            </Button>
        </div>
    );
}

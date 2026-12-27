'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { CastDestination, CastHeroTargets } from './CastTargetFields';
import { useCastPayment } from './useCastPayment';

import { HudToggleChip } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { spellLevelRoman } from '@/lib/constants/spells/spells';
import {
    useCastTargets,
    useTravelDestinations,
    useUtilityCast,
} from '@/lib/hooks/characters';
import { cn } from '@/lib/utils';
import { castableOutOfCombat } from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

export function UtilityCastButton({ spell }: { spell: BookSpell }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.spellBook');

    const { cast, isPending } = useUtilityCast(campaignId, characterId);

    const targets = useCastTargets(campaignId, characterId, spell);

    const destinations = useTravelDestinations(
        campaignId,
        characterId,
        targets.travels
    );

    const [markerId, setMarkerId] = useState('');

    const [picked, setPicked] = useState(String(spell.level));

    const [ritual, setRitual] = useState(false);

    const [question, setQuestion] = useState('');

    const payment = useCastPayment(sheet.magicLayer, spell.id, ritual);

    const levels = (sheet.slots ?? [])
        .filter((s) => s.level >= spell.level && s.current > 0)
        .map((s) => s.level);

    const level = levels.includes(Number(picked))
        ? picked
        : String(levels[0] ?? spell.level);

    const picksLevel = spell.level > 0 && !ritual && levels.length > 0;

    if (
        !castableOutOfCombat(spell) ||
        !(sheet.viewer.isOwner || sheet.viewer.isDM)
    )
        return null;

    const asked = question.trim();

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
            <CastDestination
                targets={targets}
                destinations={destinations}
                marker={{ id: markerId, set: setMarkerId }}
            />
            <CastHeroTargets targets={targets} />
            {targets.asksDm && (
                <Textarea
                    aria-label={t('dmQuestion')}
                    placeholder={t('dmQuestionPlaceholder')}
                    maxLength={500}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                />
            )}
            {payment.options.length > 0 && (
                <div
                    role="group"
                    aria-label={payment.title}
                    className="flex w-full flex-wrap gap-2"
                >
                    {payment.options.map((o) => (
                        <HudToggleChip
                            key={o.key}
                            active={payment.slotKey === o.key}
                            className={cn(
                                o.health && 'border-hud-danger text-hud-danger'
                            )}
                            onClick={() => payment.pick(o.key)}
                        >
                            {o.label}
                        </HudToggleChip>
                    ))}
                </div>
            )}
            {payment.reason && (
                <p className="w-full text-sm text-hud-muted">
                    {payment.reason}
                </p>
            )}
            <Button
                type="button"
                disabled={
                    isPending ||
                    payment.blocked ||
                    (targets.travels && !markerId)
                }
                onClick={() =>
                    cast({
                        spellId: spell.id,
                        ...(ritual
                            ? { ritual: true as const }
                            : payment.slotKey
                              ? { slotKey: payment.slotKey }
                              : picksLevel && { castLevel: Number(level) }),
                        ...(targets.travels
                            ? {
                                  travel: {
                                      markerId,
                                      companionIds: targets.selected.filter(
                                          (id) => id !== characterId
                                      ),
                                  },
                              }
                            : targets.picks && {
                                  targetCharacterIds: targets.selected,
                              }),
                        ...(targets.asksDm && asked && { question: asked }),
                    })
                }
            >
                {t('cast')}
            </Button>
        </div>
    );
}

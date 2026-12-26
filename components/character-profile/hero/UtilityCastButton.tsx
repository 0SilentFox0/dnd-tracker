'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { spellLevelRoman } from '@/lib/constants/spells';
import {
    useCastTargets,
    useTravelDestinations,
    useUtilityCast,
} from '@/lib/hooks/characters';
import { castableOutOfCombat } from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/spells';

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

    const levels = (sheet.slots ?? [])
        .filter((s) => s.level >= spell.level && s.current > 0)
        .map((s) => s.level);

    const level = levels.includes(Number(picked))
        ? picked
        : String(levels[0] ?? spell.level);

    const picksLevel = spell.level > 0 && !ritual && levels.length > 0;

    const places = (destinations.data?.maps ?? []).flatMap((m) =>
        m.markers.map((k) => ({
            value: k.id,
            label: `${m.name} · ${k.name}`,
        }))
    );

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
            {targets.travels && destinations.isError && (
                <ErrorState
                    error={destinations.error}
                    onRetry={() => void destinations.refetch()}
                />
            )}
            {targets.travels &&
                !destinations.isError &&
                !destinations.isPending &&
                (places.length ? (
                    <SelectField
                        aria-label={t('travelTo')}
                        value={markerId}
                        onValueChange={setMarkerId}
                        placeholder={t('travelTo')}
                        options={places}
                    />
                ) : (
                    <span className="text-sm">{t('travelNoDestinations')}</span>
                ))}
            {targets.picks && (
                <fieldset className="flex w-full flex-wrap items-center gap-3">
                    <legend className="sr-only">{t('castTargets')}</legend>
                    {targets.heroes.map((hero) => (
                        <Label
                            key={hero.id}
                            className="flex items-center gap-2 text-sm"
                        >
                            <Checkbox
                                checked={targets.selected.includes(hero.id)}
                                onCheckedChange={() => targets.toggle(hero.id)}
                            />
                            {hero.name}
                        </Label>
                    ))}
                </fieldset>
            )}
            {targets.asksDm && (
                <Textarea
                    aria-label={t('dmQuestion')}
                    placeholder={t('dmQuestionPlaceholder')}
                    maxLength={500}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                />
            )}
            <Button
                type="button"
                disabled={isPending || (targets.travels && !markerId)}
                onClick={() =>
                    cast({
                        spellId: spell.id,
                        ...(ritual
                            ? { ritual: true as const }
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

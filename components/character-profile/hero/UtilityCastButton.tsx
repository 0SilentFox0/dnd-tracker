'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { CastDestination, CastHeroTargets } from './CastTargetFields';
import { useCastPayment } from './useCastPayment';

import { HudToggleChip } from '@/components/hud';
import { SpellPageFooter } from '@/components/spells/book/SpellPageFooter';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import {
    CAST_REASON_FOOTER_FITS,
    spellLevelRoman,
} from '@/lib/constants/spells/spells';
import {
    useCastTargets,
    useTravelDestinations,
    useUtilityCast,
} from '@/lib/hooks/characters';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/utils/common/error-message';
import { castableOutOfCombat } from '@/lib/utils/spells/model/execution';
import type { BookSpell } from '@/types/content/spells';

/** The request of a cast: what pays for it, whom it reaches and what the DM is asked */
function castBody({
    spellId,
    ritual,
    slotKey,
    castLevel,
    targets,
    markerId,
    characterId,
    asked,
}: {
    spellId: string;
    ritual: boolean;
    slotKey: string | undefined;
    castLevel: number | undefined;
    targets: ReturnType<typeof useCastTargets>;
    markerId: string;
    characterId: string;
    asked: string;
}) {
    return {
        spellId,
        ...(ritual
            ? { ritual: true as const }
            : slotKey
              ? { slotKey }
              : castLevel !== undefined && { castLevel }),
        ...(targets.travels
            ? {
                  travel: {
                      markerId,
                      companionIds: targets.selected.filter(
                          (id) => id !== characterId
                      ),
                  },
              }
            : targets.picks && { targetCharacterIds: targets.selected }),
        ...(targets.asksDm && asked && { question: asked }),
    };
}

/** Why a travel spell cannot be cast yet, with the way to the field */
function MissingDestination({
    any,
    onChoose,
}: {
    any: boolean;
    onChoose: () => void;
}) {
    const t = useTranslations('characterProfile.spellBook');

    if (!any)
        return (
            <p className="mt-1 line-clamp-2 text-base text-hud-muted">
                {t('travelNoDestinations')}
            </p>
        );

    return (
        <Button
            type="button"
            variant="link"
            className="p-0 text-base"
            onClick={onChoose}
        >
            {t('travelTo')}?
        </Button>
    );
}

function PaymentChips({
    payment,
}: {
    payment: ReturnType<typeof useCastPayment>;
}) {
    if (payment.options.length === 0) return null;

    return (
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
    );
}

/** The button at the foot of every page, with why it is refused beside it */
function CastFooter({
    disabled,
    onCast,
    reason: refused,
    failure,
    destination,
}: {
    disabled: boolean;
    onCast: () => void;
    reason: string | undefined;
    failure: Error | null;
    destination?: { any: boolean; choose: () => void };
}) {
    const t = useTranslations('characterProfile.spellBook');

    const tStates = useTranslations('common.states');

    const reason =
        refused ?? (failure ? errorMessage(failure, tStates('error')) : null);

    return (
        <SpellPageFooter>
            <Button type="button" disabled={disabled} onClick={onCast}>
                {t('cast')}
            </Button>
            {reason && (
                <p className="mt-1 line-clamp-2 text-base text-hud-muted">
                    {reason}
                </p>
            )}
            {destination && (
                <MissingDestination
                    any={destination.any}
                    onChoose={destination.choose}
                />
            )}
        </SpellPageFooter>
    );
}

/** The level of the slot and, for a ritual spell, casting it without one */
function CastOptions({
    levels,
    level,
    ritual,
}: {
    levels: number[];
    level: { value: string; set: (value: string) => void };
    ritual?: { on: boolean; set: (on: boolean) => void };
}) {
    const t = useTranslations('characterProfile.spellBook');

    return (
        <>
            {levels.length > 0 && (
                <SelectField
                    aria-label={t('castLevel')}
                    value={level.value}
                    onValueChange={level.set}
                    options={levels.map((l) => ({
                        value: String(l),
                        label: spellLevelRoman(l),
                    }))}
                />
            )}
            {ritual && (
                <Label className="flex items-center gap-2 text-sm">
                    <Checkbox
                        checked={ritual.on}
                        onCheckedChange={(v) => ritual.set(v === true)}
                    />
                    {t('castRitual')}
                </Label>
            )}
        </>
    );
}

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

    const destinationRef = useRef<HTMLDivElement | null>(null);

    // focus takes the book to the page of the field
    const focusDestination = () =>
        destinationRef.current
            ?.querySelector<HTMLElement>('button, select, input')
            ?.focus({ preventScroll: true });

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
            <CastOptions
                levels={picksLevel ? levels : []}
                level={{ value: level, set: setPicked }}
                ritual={
                    spell.ritual ? { on: ritual, set: setRitual } : undefined
                }
            />
            <div ref={destinationRef} className="contents">
                <CastDestination
                    targets={targets}
                    destinations={destinations}
                    marker={{ id: markerId, set: setMarkerId }}
                />
            </div>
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
            <PaymentChips payment={payment} />
            {payment.reason && payment.reason.length > CAST_REASON_FOOTER_FITS && (
                <p className="w-full text-sm text-hud-muted">
                    {payment.reason}
                </p>
            )}
            <CastFooter
                disabled={
                    isPending ||
                    payment.blocked ||
                    (targets.travels && !markerId)
                }
                onCast={() =>
                    cast(
                        castBody({
                            spellId: spell.id,
                            ritual,
                            slotKey: payment.slotKey,
                            castLevel: picksLevel ? Number(level) : undefined,
                            targets,
                            markerId,
                            characterId,
                            asked,
                        })
                    )
                }
                reason={payment.reason}
                failure={targets.travels ? destinations.error : null}
                destination={
                    targets.travels && !markerId && destinations.data
                        ? {
                              any: destinations.data.maps.some(
                                  (m) => m.markers.length > 0
                              ),
                              choose: focusDestination,
                          }
                        : undefined
                }
            />
        </div>
    );
}

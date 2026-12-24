'use client';

import { useTranslations } from 'next-intl';
import { Pencil, Trash2, TrendingUp } from 'lucide-react';

import { HeroPortrait } from '@/components/character-profile/hero/HeroPortrait';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HudCard, HudPill, HudStatChip } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import { useHeroClassMode } from '@/components/systems/use-hero-class-mode';
import { CharacterType } from '@/lib/constants/characters';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRuleSystem } from '@/lib/hooks/systems';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';
import { resolveClassEntries } from '@/lib/utils/characters/class-entries';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { currentHp } from '@/lib/utils/characters/resources/hp';
import { roleLabel } from '@/lib/utils/characters/role-label';
import { levelUpAvailable } from '@/lib/utils/characters/xp';
import { signed } from '@/lib/utils/common/format';
import { rerollTokenOn } from '@/lib/utils/rules/reroll-token-on';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { ShownInitiative } from '@/types/character-sheet';
import type { CharacterListItem } from '@/types/characters';

interface DmCharacterCardProps {
    character: CharacterListItem;
    campaignId: string;
    busy: boolean;
    leaving?: boolean;
    maxLevel?: number;
    actions: { onLevelUp?: () => void; onDelete: () => void };
    compact?: boolean;
}

function InitiativeChip({ initiative, initiativeRolled }: ShownInitiative) {
    const t = useTranslations('characters.card');

    return (
        <HudStatChip
            short={t('statInitiative')}
            value={initiativeRolled ? signed(initiative) : initiative}
        />
    );
}

export function DmCharacterCard({
    character,
    campaignId,
    busy,
    leaving,
    maxLevel = 20,
    actions,
    compact = false,
}: DmCharacterCardProps) {
    const t = useTranslations('characters.card');

    const text = useText();

    const tc = useTranslations('common.actions');

    const { data: rules } = useCampaignRules(campaignId);

    const classMode = useHeroClassMode(campaignId);

    const { key: systemKey, system, ready } = useRuleSystem({ campaignId });

    const columns = system ? statColumnsOf(system) : undefined;

    const RerollToken = ready
        ? systemUiOf(systemKey, rules?.system.modules).rerollToken
        : undefined;

    const armorStats = !!columns?.has('armorClass');

    const hideProgression =
        !ready || systemUiOf(systemKey, rules?.system.modules).hideProgression;

    const hpChip = text(system?.progression.hpLabel.chip ?? 'HP');

    const calling = character.role
        ? roleLabel(character.role)
        : columns?.has('classes') && character.class;

    const classPick = classMode.enabled && !!character.classes?.length;

    const entries =
        classMode.enabled && character.classes?.length
            ? resolveClassEntries(character.classes, classMode.byId)
            : null;

    const topClass = entries?.reduce<(typeof entries)[number] | null>(
        (best, e) => (e.class && (!best || e.level > best.level) ? e : best),
        null
    )?.class;

    const ooc = rules?.outOfCombat;

    const maxHp =
        character.maxHp ??
        (rules
            ? characterBaseHp(character, {
                  entries,
                  rules,
                  characteristics: character.characteristics,
              }).total
            : null);

    const hp =
        maxHp !== null && ooc?.persistResources && character.resources
            ? currentHp(character.resources, maxHp)
            : maxHp;

    const levelReady =
        !hideProgression &&
        !!system &&
        !!ooc?.xp &&
        levelUpAvailable(
            system.progression,
            { level: character.level, experience: character.experience ?? 0 },
            maxLevel
        );

    const isNpc = character.type === CharacterType.NPC_HERO;

    return (
        <HudCard
            link={{
                href: `/campaigns/${campaignId}/dm/characters/${character.id}`,
                label: character.name,
            }}
            state={{ leaving }}
            className={
                compact ? 'flex items-center gap-3 p-2' : 'space-y-3 p-3'
            }
        >
            <HeroPortrait
                src={character.avatar}
                name={character.name}
                className={
                    compact
                        ? 'h-12 w-12 shrink-0 rounded-lg text-lg'
                        : 'max-h-72'
                }
                variant="card"
                classVisual={topClass}
            />
            <div
                className={cn(
                    'flex gap-3',
                    compact ? 'min-w-0 flex-1 items-center' : 'items-start'
                )}
            >
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="hud-sc truncate text-lg leading-6 text-hud-ink">
                        {character.name}
                    </p>
                    <p className="truncate text-xs text-hud-muted">
                        {character.race}
                        {character.subrace ? ` (${character.subrace})` : ''}
                        {calling && ` · ${calling}`}
                    </p>
                    <div className="flex min-w-0 items-center gap-1.5">
                        <HudPill tone={isNpc ? 'npc' : 'meta'}>
                            {isNpc ? t('npcHero') : t('player')}
                        </HudPill>
                        {RerollToken &&
                            rules &&
                            rerollTokenOn(rules) &&
                            character.inspiration && <RerollToken.CardMark />}
                        {levelReady && (
                            <HudPill tone="accent">{t('levelReady')}</HudPill>
                        )}
                        {!isNpc && (
                            <span className="truncate text-xs text-hud-muted">
                                {character.user?.displayName || t('unassigned')}
                            </span>
                        )}
                    </div>
                </div>
                <ActionsMenu
                    label={t('actions')}
                    triggerClassName="h-8 w-8 shrink-0 rounded-full text-hud-muted hover:bg-transparent hover:text-hud-ink"
                    onTriggerClick={(e) => e.preventDefault()}
                    actions={[
                        {
                            label: tc('edit'),
                            icon: Pencil,
                            href: `/campaigns/${campaignId}/dm/characters/${character.id}`,
                        },
                        ...(actions.onLevelUp && !classPick && !hideProgression
                            ? [
                                  {
                                      label: t('levelUp'),
                                      icon: TrendingUp,
                                      onSelect: actions.onLevelUp,
                                      disabled: busy,
                                  },
                              ]
                            : []),
                        {
                            label: tc('delete'),
                            icon: Trash2,
                            onSelect: actions.onDelete,
                            destructive: true,
                            separatorBefore: true,
                        },
                    ]}
                />
            </div>
            <div className={cn('flex gap-1.5', compact && 'shrink-0')}>
                {!hideProgression && (
                    <HudStatChip
                        short={t('statLevel')}
                        value={character.level}
                    />
                )}
                {ready && (
                    <HudStatChip
                        short={hpChip}
                        label={hpChip}
                        value={
                            maxHp === null
                                ? '—'
                                : ooc?.persistResources
                                  ? character.resources?.dead
                                      ? t('dead')
                                      : `${hp}/${maxHp}`
                                  : maxHp
                        }
                    />
                )}
                {armorStats && (
                    <HudStatChip short="AC" value={character.armorClass} />
                )}
                {armorStats && character.sheetInitiative && (
                    <InitiativeChip {...character.sheetInitiative} />
                )}
            </div>
        </HudCard>
    );
}

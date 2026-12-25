'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { AlignmentGrid } from '@/components/characters/basic/AlignmentGrid';
import { BasicPanel } from '@/components/characters/basic/BasicPanel';
import { HudSegmented } from '@/components/hud';
import type { SystemHeroUi } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { LabeledInput, LabeledNumberInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import type { HeroKind } from '@/lib/constants/hero-kinds';
import { useArchetypeOptions } from '@/lib/hooks/characters';
import { memberOptions } from '@/lib/utils/campaigns/member-options';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { subraceOptions } from '@/lib/utils/races/subrace-options';
import { CampaignMember } from '@/types/campaigns';
import type { Race } from '@/types/races';

interface CharacterBasicInfoProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    campaignMembers?: CampaignMember[];
    races?: Race[];
    isPlayerView?: boolean;
    hide?: {
        name?: boolean;
        progression?: boolean;
        lineage?: boolean;
        class?: boolean;
        className?: boolean;
        alignment?: boolean;
    };
    /** What the archetype field offers; without it there is no field */
    archetypes?: readonly HeroKind[];
    /** `field` replaces level, class and archetype: the system levels this hero by its own rows */
    slots?: {
        field?: ReactNode;
        action?: ReactNode;
        aside?: ReactNode;
        /** Fields of the system's own, beside the origin and the class */
        hero?: Pick<SystemHeroUi, 'LineageVariantField' | 'ClassPathField'>;
    };
}

type BasicInfo = CharacterFormBindings['basicInfo'];

type Hidden = NonNullable<CharacterBasicInfoProps['hide']>;

function IdentityPanel({
    basicInfo: { data, set },
    campaignMembers,
    hide,
}: {
    basicInfo: BasicInfo;
    campaignMembers: CampaignMember[];
    hide: Hidden;
}) {
    const t = useTranslations('characters.form.basic');

    const ts = useTranslations('characterProfile.basic.sections');

    const { name, type, controlledBy } = data;

    return (
        <BasicPanel title={ts('identity')}>
            <div className="grid gap-4">
                {!hide.name && (
                    <LabeledInput
                        id="name"
                        label={t('name')}
                        value={name}
                        onChange={(e) => set('name', e.target.value)}
                        required
                        placeholder={t('namePlaceholder')}
                        containerClassName="w-full min-w-0"
                        className="hud-title w-full text-xl"
                    />
                )}
                <div className="ds-fields">
                    <div className="flex min-w-0 flex-col gap-1.5">
                        <Label htmlFor={`type-${type}`}>{t('type')}</Label>
                        <HudSegmented
                            id="type"
                            label={t('type')}
                            value={type}
                            onValueChange={(value) =>
                                set('type', value as CharacterTypeValue)
                            }
                            options={[
                                {
                                    value: CharacterType.PLAYER,
                                    label: t('typePlayer'),
                                },
                                {
                                    value: CharacterType.NPC_HERO,
                                    label: t('typeNpcHero'),
                                },
                            ]}
                        />
                    </div>
                    {type === CharacterType.PLAYER && (
                        <div className="w-full min-w-0">
                            <Label htmlFor="controlledBy">
                                {t('controlledBy')}
                            </Label>
                            <SelectField
                                id="controlledBy"
                                value={controlledBy}
                                onValueChange={(value) =>
                                    set('controlledBy', value)
                                }
                                placeholder={t('controlledByPlaceholder')}
                                options={memberOptions(campaignMembers)}
                                required
                                triggerClassName="w-full"
                            />
                        </div>
                    )}
                </div>
            </div>
        </BasicPanel>
    );
}

function OriginPanel({
    basicInfo,
    races,
    hide,
    VariantField,
}: {
    basicInfo: BasicInfo;
    races: Race[];
    hide: Hidden;
    VariantField: SystemHeroUi['LineageVariantField'];
}) {
    const t = useTranslations('characters.form.basic');

    const to = useTranslations('characterProfile.sheet.from');

    const { data, set } = basicInfo;

    const { race, alignment } = data;

    return (
        <BasicPanel title={to('origin')}>
            <div className="ds-fields">
                <div className="w-full min-w-0">
                    <Label htmlFor="race">{t('race')}</Label>
                    <SelectField
                        id="race"
                        value={race}
                        onValueChange={(value) => set('race', value)}
                        placeholder={t('racePlaceholder')}
                        options={races.map((r) => ({
                            value: r.name,
                            label: r.name,
                        }))}
                        required
                        triggerClassName="w-full"
                    />
                    {races.length === 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                            {t('noRaces')}
                        </p>
                    )}
                </div>
                {VariantField && (
                    <VariantField
                        basicInfo={basicInfo}
                        names={subraceOptions(
                            races.find((r) => r.name === race)
                        )}
                    />
                )}
                {!hide.alignment && (
                    <div className="ds-span flex flex-col gap-1.5">
                        <Label>{t('alignment')}</Label>
                        <AlignmentGrid
                            id="alignment"
                            value={alignment || null}
                            onChange={(value) => set('alignment', value ?? '')}
                            allowNone
                        />
                    </div>
                )}
            </div>
        </BasicPanel>
    );
}

/** Level, class and archetype of a hero whose system has no rows of its own */
function ProgressionFields({
    basicInfo,
    PathField,
    show,
    archetypes,
}: {
    basicInfo: BasicInfo;
    PathField: SystemHeroUi['ClassPathField'];
    show: {
        level: boolean;
        class: boolean;
        className: boolean;
        archetype: boolean;
    };
    archetypes: ReturnType<typeof useArchetypeOptions>;
}) {
    const t = useTranslations('characters.form.basic');

    const { data, set } = basicInfo;

    return (
        <div className="ds-fields ds-fields--num">
            {show.level && (
                <LabeledNumberInput
                    id="level"
                    label={t('level')}
                    min={1}
                    max={30}
                    emptyValue={1}
                    value={data.level}
                    onChange={(v) => set('level', v)}
                    containerClassName="w-full min-w-0"
                    className="w-full"
                />
            )}
            {show.class && show.className && (
                <LabeledInput
                    id="class"
                    label={t('class')}
                    value={data.class}
                    onChange={(e) => set('class', e.target.value)}
                    required
                    placeholder={t('classPlaceholder')}
                    containerClassName="w-full min-w-0"
                    className="w-full"
                />
            )}
            {show.class && PathField && (
                <PathField
                    basicInfo={basicInfo}
                    containerClassName="w-full min-w-0"
                />
            )}
            {show.archetype && (
                <div className="w-full min-w-0">
                    <Label htmlFor="archetype">{t('archetype')}</Label>
                    <SelectField
                        id="archetype"
                        value={data.archetype || ''}
                        onValueChange={(value) => set('archetype', value)}
                        options={archetypes.options}
                        allowNone
                        noneLabel={archetypes.universalLabel}
                        triggerClassName="w-full"
                    />
                </div>
            )}
        </div>
    );
}

export function CharacterBasicInfo({
    basicInfo,
    campaignMembers = [],
    races = [],
    isPlayerView = false,
    hide = {},
    archetypes,
    slots,
}: CharacterBasicInfoProps) {
    const ts = useTranslations('characterProfile.basic.sections');

    const archetypeOptions = useArchetypeOptions(archetypes);

    const classField = slots?.field;

    const showLevel = !classField && !hide.progression;

    const showArchetype = !isPlayerView && showLevel && !!archetypes;

    const showClasses = showLevel || !hide.class || showArchetype;

    return (
        <div className="@container flex w-full flex-col gap-4">
            <div className="grid gap-4 @[56rem]:grid-cols-2">
                <IdentityPanel
                    basicInfo={basicInfo}
                    campaignMembers={campaignMembers}
                    hide={hide}
                />
                {!hide.lineage && (
                    <OriginPanel
                        basicInfo={basicInfo}
                        races={races}
                        hide={hide}
                        VariantField={slots?.hero?.LineageVariantField}
                    />
                )}
            </div>
            {(showClasses || slots?.aside) && (
                <div className="grid gap-4 @[56rem]:grid-cols-[minmax(0,1fr)_auto] @[56rem]:items-start">
                    {showClasses && (
                        <BasicPanel
                            title={ts('classes')}
                            action={slots?.action}
                        >
                            {!hide.class && classField}
                            {!classField && (
                                <ProgressionFields
                                    basicInfo={basicInfo}
                                    PathField={slots?.hero?.ClassPathField}
                                    show={{
                                        level: showLevel,
                                        class: !hide.class,
                                        className: !hide.className,
                                        archetype: showArchetype,
                                    }}
                                    archetypes={archetypeOptions}
                                />
                            )}
                        </BasicPanel>
                    )}
                    {slots?.aside}
                </div>
            )}
        </div>
    );
}

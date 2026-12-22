'use client';

import {
    Fragment,
    type ReactNode,
    useEffect,
    useEffectEvent,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { ChoicePicker, type PickerContext } from '../picker/ChoicePicker';
import { CustomBackgroundDialog } from '../picker/CustomBackgroundDialog';
import {
    classPickerContext,
    issueFor,
    pickerBase,
} from '../picker/picker-context';

import { HudButton } from '@/components/hud';
import { HUD_SELECT_TRIGGER_CLASS, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type { ChoiceRefsView } from '@/lib/hooks/characters';
import { useTranslator } from '@/lib/i18n/use-translator';
import { mergeBackground } from '@/lib/utils/backgrounds/selection';
import { classChoiceDefs } from '@/lib/utils/characters/choices/class-choices';
import { isChoiceOpen } from '@/lib/utils/characters/choices/count';
import type { BackgroundData } from '@/types/backgrounds';
import type {
    Choice,
    ChoiceHero,
    ChoiceIssue,
    ChoicePick,
    ChoicesState,
    Picks,
} from '@/types/choices';

interface ChoicesEditorProps {
    state: { data: ChoicesState; set: (next: ChoicesState) => void };
    refs: ChoiceRefsView;
    hero: ChoiceHero;
    issues?: ChoiceIssue[];
    saved?: ChoicesState;
    only?: { classId: string; level: number; multiclass?: boolean };
    creation?: boolean | { createBackground?: { campaignId: string } };
    paged?: { page: number; onPages: (count: number) => void };
}

export function ChoicesEditor({
    state: { data, set },
    refs,
    hero,
    issues,
    saved,
    only,
    creation = false,
    paged,
}: ChoicesEditorProps) {
    const createBackground =
        typeof creation === 'object' ? creation.createBackground : undefined;

    const t = useTranslations('choices');

    const [creatingBackground, setCreatingBackground] = useState(false);

    // Radix's native select emits onValueChange('') for a value whose option is not rendered yet, so the option goes in one commit and the selection in the next
    const [created, setCreated] = useState<BackgroundData | null>(null);

    const selectCreated = useEffectEvent((b: BackgroundData) =>
        set({ ...data, ...mergeBackground(data, { backgroundId: b.id }) })
    );

    useEffect(() => {
        if (created) selectCreated(created);
    }, [created]);

    const backgroundsById = created
        ? { [created.id]: created, ...refs.backgroundsById }
        : refs.backgroundsById;

    const tg = useTranslator('gameTerms');

    const base = pickerBase(data, refs, hero, saved);

    let pageCount = 0;

    const page = (node: ReactNode) => {
        if (!paged) return node;

        const index = pageCount++;

        return (
            <div key={index} hidden={index !== paged.page} className="contents">
                {node}
            </div>
        );
    };

    const section = (
        title: ReactNode,
        items: ReactNode[],
        body: ReactNode = items
    ) =>
        paged ? (
            items.map((item) =>
                page(<HudSection title={title}>{item}</HudSection>)
            )
        ) : (
            <HudSection title={title}>{body}</HudSection>
        );

    const pickers = (
        defs: readonly Choice[],
        picks: Picks,
        ctx: PickerContext,
        path: string,
        onPicks: (next: Picks) => void,
        filter: (c: Choice) => boolean
    ) =>
        defs
            .filter(filter)
            .map((c) => (
                <ChoicePicker
                    key={c.id}
                    choice={c}
                    value={picks[c.id] ?? []}
                    onChange={(list: ChoicePick[]) =>
                        onPicks({ ...picks, [c.id]: list })
                    }
                    ctx={ctx}
                    error={issueFor(issues, `${path}.${c.id}`)}
                />
            ));

    const raceDefs = refs.race?.choices ?? [];

    const background = data.backgroundId
        ? backgroundsById?.[data.backgroundId]
        : null;

    const backgroundFeat = background?.originFeatId
        ? refs.featsById[background.originFeatId]
        : null;

    const originFeats = refs.feats.filter((f) => f.type === 'origin');

    const origin = data.feats.find((f) => f.source === 'origin');

    const racePickers = pickers(
        raceDefs,
        data.raceChoices,
        { ...base, level: hero.level, maxSlotLevel: 0 },
        'raceChoices',
        (raceChoices) => set({ ...data, raceChoices }),
        (c) => isChoiceOpen(c, hero.level, 'race')
    );

    const bgCtx = { ...base, level: hero.level, maxSlotLevel: 0 };

    const bgPickers = background
        ? pickers(
              background.choices,
              data.backgroundChoices ?? {},
              bgCtx,
              'backgroundChoices',
              (backgroundChoices) => set({ ...data, backgroundChoices }),
              (c) => isChoiceOpen(c, hero.level, 'background')
          )
        : [];

    const featPickers = backgroundFeat
        ? pickers(
              backgroundFeat.choices,
              data.backgroundFeatPicks ?? {},
              bgCtx,
              'backgroundFeatPicks',
              (backgroundFeatPicks) => set({ ...data, backgroundFeatPicks }),
              () => true
          )
        : [];

    const featHeading = backgroundFeat && (
        <p className="hud-sc">
            {t('editor.backgroundFeat', { name: backgroundFeat.name })}
        </p>
    );

    const backgroundSelect = (
        <>
            <Label variant="plain" className="block space-y-2">
                {t('editor.background')}
                <SelectField
                    aria-label={t('editor.background')}
                    triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-full`}
                    value={data.backgroundId ?? ''}
                    onValueChange={(backgroundId) =>
                        set({
                            ...data,
                            ...mergeBackground(data, {
                                backgroundId: backgroundId || null,
                            }),
                        })
                    }
                    allowNone
                    noneLabel={t('editor.noBackground')}
                    options={Object.values(backgroundsById ?? {}).map((b) => ({
                        value: b.id,
                        label: b.name,
                    }))}
                />
            </Label>
            <p className="text-xs text-hud-muted">
                {t('editor.backgroundHint')}
            </p>
            {createBackground && (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreatingBackground(true)}
                    >
                        {t('wizard.background.custom.button')}
                    </Button>
                    <CustomBackgroundDialog
                        open={creatingBackground}
                        onOpenChange={setCreatingBackground}
                        campaignId={createBackground.campaignId}
                        onCreated={setCreated}
                    />
                </>
            )}
        </>
    );

    const backgroundDetails = background && (
        <>
            {background.description && (
                <p className="text-sm whitespace-pre-line">
                    {background.description}
                </p>
            )}
            <p>
                {background.skillProficiencies
                    .map((s) => tg(`dndSkills.${s}`))
                    .join(', ')}
            </p>
            <p>{background.toolProficiencies.join(', ')}</p>
            {background.equipmentText && (
                <p className="text-sm whitespace-pre-line">
                    {background.equipmentText}
                </p>
            )}
            {origin && (
                <div role="alert" className="text-sm text-hud-danger">
                    {t('editor.originFirst')}
                    <HudButton
                        type="button"
                        className="ml-2 underline"
                        onClick={() =>
                            set({
                                ...data,
                                feats: data.feats.filter(
                                    (f) => f.source !== 'origin'
                                ),
                            })
                        }
                    >
                        {t('editor.replaceOrigin')}
                    </HudButton>
                </div>
            )}
        </>
    );

    const backgroundIssue = issueFor(issues, 'backgroundId') && (
        <p role="alert">{issueFor(issues, 'backgroundId')}</p>
    );

    const backgroundItems: ReactNode[] = [
        <Fragment key="select">
            {backgroundSelect}
            {backgroundDetails && (
                <div className="space-y-3">{backgroundDetails}</div>
            )}
            {backgroundIssue}
        </Fragment>,
        ...bgPickers,
        ...featPickers.map((picker, i) => (
            <div key={`feat-${i}`} className="space-y-3">
                {i === 0 && featHeading}
                {picker}
            </div>
        )),
    ];

    const content = (
        <div className="ds-sections">
            {!only &&
                hero.classMode &&
                section(
                    t('editor.background'),
                    backgroundItems,
                    <>
                        {backgroundSelect}
                        {background && (
                            <div className="space-y-3">
                                {backgroundDetails}
                                {bgPickers}
                                {backgroundFeat && (
                                    <div className="space-y-3">
                                        {featHeading}
                                        {featPickers}
                                    </div>
                                )}
                            </div>
                        )}
                        {backgroundIssue}
                    </>
                )}
            {!only &&
                raceDefs.length > 0 &&
                section(
                    t('editor.race', { name: refs.race?.name ?? '' }),
                    racePickers,
                    <div className="space-y-4">{racePickers}</div>
                )}

            {!only &&
                !background &&
                hero.classMode &&
                originFeats.length > 0 &&
                page(
                    <HudSection title={t('editor.originFeat')}>
                        <ChoicePicker
                            choice={{
                                id: 'origin',
                                label: t('editor.originFeat'),
                                level: 1,
                                count: 1,
                                kind: 'feat',
                                featTypes: ['origin'],
                            }}
                            value={
                                origin
                                    ? [
                                          {
                                              id: origin.id,
                                              ...(origin.picks && {
                                                  picks: origin.picks,
                                              }),
                                          },
                                      ]
                                    : []
                            }
                            onChange={(list) =>
                                set({
                                    ...data,
                                    feats: [
                                        ...data.feats.filter(
                                            (f) => f.source !== 'origin'
                                        ),
                                        ...list.map((p) => ({
                                            id: p.id,
                                            source: 'origin' as const,
                                            ...(p.picks && { picks: p.picks }),
                                        })),
                                    ],
                                })
                            }
                            ctx={{
                                ...base,
                                level: hero.level,
                                maxSlotLevel: 0,
                            }}
                            error={issueFor(issues, 'feats')}
                        />
                    </HudSection>
                )}

            {hero.classMode &&
                data.classes
                    .filter((e) => !only || e.classId === only.classId)
                    .map((entry) => {
                        const cls = refs.classesById[entry.classId];

                        if (!cls) return null;

                        const subclass =
                            cls.subclasses.find(
                                (s) => s.id === entry.subclassId
                            ) ?? null;

                        const defs = classChoiceDefs(
                            cls,
                            subclass,
                            only
                                ? !!only.multiclass
                                : data.classes.indexOf(entry) > 0
                        );

                        const ctx = classPickerContext(base, cls, entry);

                        const setPicks = (choices: Picks) =>
                            set({
                                ...data,
                                classes: data.classes.map((e) =>
                                    e.classId === entry.classId
                                        ? { ...e, choices }
                                        : e
                                ),
                            });

                        const filter = only
                            ? (c: Choice) =>
                                  c.level <= only.level &&
                                  (c.level === only.level ||
                                      typeof c.count !== 'number')
                            : (c: Choice) =>
                                  isChoiceOpen(c, entry.level, 'class');

                        const list = pickers(
                            defs,
                            entry.choices ?? {},
                            ctx,
                            `classes.${entry.classId}`,
                            setPicks,
                            filter
                        );

                        const kitChoice =
                            !!creation && !only && data.classes[0] === entry
                                ? defs.find((c) => c.atCreation)
                                : undefined;

                        return (
                            <Fragment key={entry.classId}>
                                {kitChoice &&
                                    page(
                                        <HudSection title={t('kit.title')}>
                                            <div className="space-y-3">
                                                <p className="text-xs text-hud-muted">
                                                    {t('kit.optional')}
                                                </p>
                                                <ChoicePicker
                                                    choice={kitChoice}
                                                    value={
                                                        entry.choices?.[
                                                            kitChoice.id
                                                        ] ?? []
                                                    }
                                                    onChange={(picked) =>
                                                        setPicks({
                                                            ...entry.choices,
                                                            [kitChoice.id]:
                                                                picked,
                                                        })
                                                    }
                                                    ctx={ctx}
                                                    error={issueFor(
                                                        issues,
                                                        `classes.${entry.classId}.${kitChoice.id}`
                                                    )}
                                                />
                                                <HudButton
                                                    type="button"
                                                    className="underline"
                                                    disabled={
                                                        !entry.choices?.[
                                                            kitChoice.id
                                                        ]?.length
                                                    }
                                                    onClick={() =>
                                                        setPicks({
                                                            ...entry.choices,
                                                            [kitChoice.id]: [],
                                                        })
                                                    }
                                                >
                                                    {t('kit.none')}
                                                </HudButton>
                                            </div>
                                        </HudSection>
                                    )}
                                {list.length > 0 &&
                                    section(
                                        `${cls.name} ${entry.level}`,
                                        list,
                                        <div className="space-y-4">{list}</div>
                                    )}
                            </Fragment>
                        );
                    })}
        </div>
    );

    const total = pageCount;

    const onPages = paged?.onPages;

    useEffect(() => {
        onPages?.(total);
    }, [onPages, total]);

    return content;
}

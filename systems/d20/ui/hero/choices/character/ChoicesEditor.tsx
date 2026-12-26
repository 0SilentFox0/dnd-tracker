'use client';

import { useTranslations } from 'next-intl';

import { BackgroundChoices } from './BackgroundChoices';
import { ChoicePickers, type EditorView } from './ChoicePickers';
import { ClassChoices } from './ClassChoices';
import { OriginFeatChoice } from './OriginFeatChoice';

import { HudSection } from '@/components/hud/form';
import { isChoiceOpen } from '@/systems/d20/rules/choices/count';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import { pickerBase } from '@/systems/d20/ui/hero/choices/picker/picker-context';

interface ChoicesEditorProps extends Pick<
    EditorView,
    'state' | 'refs' | 'hero'
> {
    check?: { issues?: ChoiceIssue[]; saved?: ChoicesState };
    only?: { classId: string; level: number; multiclass?: boolean };
}

export function ChoicesEditor({
    state,
    refs,
    hero,
    check: { issues, saved } = {},
    only,
}: ChoicesEditorProps) {
    const t = useTranslations('choices');

    const { data, set } = state;

    const base = pickerBase(data, refs, hero, saved);

    const view: EditorView = {
        state,
        refs,
        hero,
        issues,
        base,
        heroCtx: { ...base, level: hero.level, maxSlotLevel: 0 },
    };

    const raceDefs = refs.race?.choices ?? [];

    const background = data.backgroundId
        ? refs.backgroundsById?.[data.backgroundId]
        : null;

    const freeOrigin =
        !background && refs.feats.some((f) => f.type === 'origin');

    const { classMode } = hero;

    return (
        <div className="ds-sections">
            {!only && classMode && (
                <BackgroundChoices view={view} background={background} />
            )}
            {!only && raceDefs.length > 0 && (
                <HudSection
                    title={t('editor.race', { name: refs.race?.name ?? '' })}
                >
                    <div className="space-y-4">
                        <ChoicePickers
                            defs={raceDefs.filter((c) =>
                                isChoiceOpen(c, hero.level, 'race')
                            )}
                            picks={data.raceChoices}
                            ctx={view.heroCtx}
                            issues={issues}
                            path="raceChoices"
                            onPicks={(raceChoices) =>
                                set({ ...data, raceChoices })
                            }
                        />
                    </div>
                </HudSection>
            )}
            {!only && classMode && freeOrigin && (
                <OriginFeatChoice view={view} />
            )}
            {classMode &&
                data.classes
                    .filter((e) => !only || e.classId === only.classId)
                    .map((entry) => (
                        <ClassChoices
                            key={entry.classId}
                            view={view}
                            entry={entry}
                            only={only}
                        />
                    ))}
        </div>
    );
}

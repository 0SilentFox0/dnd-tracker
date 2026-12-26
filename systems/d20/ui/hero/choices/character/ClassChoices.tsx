'use client';

import { ChoicePickers, type EditorView } from './ChoicePickers';

import { HudSection } from '@/components/hud/form';
import { isChoiceOpen } from '@/systems/d20/rules/choices/count';
import { classChoiceDefs } from '@/systems/d20/rules/choices/sources/class-choices';
import type { Choice } from '@/systems/d20/types/choices';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';
import { classPickerContext } from '@/systems/d20/ui/hero/choices/picker/picker-context';

/** A level-up shows the choices of its level and those whose count grows with the class */
const isLevelUpChoice = (c: Choice, level: number) =>
    c.level <= level && (c.level === level || typeof c.count !== 'number');

export function ClassChoices({
    view: {
        state: { data, set },
        refs,
        issues,
        base,
    },
    entry,
    only,
}: {
    view: EditorView;
    entry: CharacterClassEntry;
    only?: { level: number; multiclass?: boolean };
}) {
    const cls = refs.classesById[entry.classId];

    if (!cls) return null;

    const subclass =
        cls.subclasses.find((s) => s.id === entry.subclassId) ?? null;

    const defs = classChoiceDefs(
        cls,
        subclass,
        only ? !!only.multiclass : data.classes.indexOf(entry) > 0
    ).filter((c) =>
        only
            ? isLevelUpChoice(c, only.level)
            : isChoiceOpen(c, entry.level, 'class')
    );

    if (defs.length === 0) return null;

    return (
        <HudSection title={`${cls.name} ${entry.level}`}>
            <div className="space-y-4">
                <ChoicePickers
                    defs={defs}
                    picks={entry.choices ?? {}}
                    ctx={classPickerContext(base, cls, entry)}
                    issues={issues}
                    path={`classes.${entry.classId}`}
                    onPicks={(choices) =>
                        set({
                            ...data,
                            classes: data.classes.map((e) =>
                                e.classId === entry.classId
                                    ? { ...e, choices }
                                    : e
                            ),
                        })
                    }
                />
            </div>
        </HudSection>
    );
}

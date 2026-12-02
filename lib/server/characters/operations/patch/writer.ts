import type { Prisma } from '@prisma/client';

import {
    type ClassesResult,
    computeUpdate,
    editableData,
    resolveClasses,
} from './editable';
import type { Campaign, CharacterRecord, Gate, Parsed } from './types';

import { type ChoiceFields } from '@/lib/server/characters/choices/resolve-choices';
import { systemLevelResetWriters } from '@/lib/server/systems/registry';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { toInputJson } from '@/lib/utils/common/json';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { splitColumnView } from '@/lib/utils/rules/systems/column-view';
import {
    keepStoredColumns,
    STORED_COLUMN,
    storedColumnUpdate,
} from '@/lib/utils/rules/systems/stored-columns';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

interface UpdateWriterInput {
    character: CharacterRecord;
    data: Parsed;
    avatar: string | null | undefined;
    resolved: ClassesResult;
    computedState: Awaited<ReturnType<typeof computeUpdate>>;
    system: RuleSystemDefinition;
    rules: Campaign['rules'];
}

export function updateWriter({
    character,
    data,
    avatar,
    resolved,
    computedState,
    system,
    rules,
}: UpdateWriterInput) {
    const { fromClasses, finalLevel } = resolved;

    const { computed, classSeenLevel, restoredSlots } = computedState;

    const { systemBaseline: _baseline, ...columns } = data;

    const { morale, ...rest } = columns;

    const classesData = fromClasses && {
        class: fromClasses.class,
        subclass: fromClasses.subclass,
        spellSlots: fromClasses.spellSlots as Prisma.InputJsonValue,
        ...(fromClasses.spellcastingAbility && {
            spellcastingAbility: fromClasses.spellcastingAbility,
        }),
    };

    return async (
        db: Prisma.TransactionClient,
        classes: ClassesResult['classesInput'],
        choiceFields?: ChoiceFields,
        characteristics?: unknown,
        prev: unknown = character.characteristics
    ) => {
        const view = splitColumnView(
            { ...columns, ...computed.abilityScores, ...choiceFields },
            system,
            prev
        );

        const kept = (value: unknown) =>
            value === undefined ? undefined : keepStoredColumns(value, prev);

        const nextCharacteristics =
            kept(characteristics) ??
            view.characteristics ??
            kept(data.characteristics);

        const stored =
            typeof morale === 'number'
                ? storedColumnUpdate(
                      { characteristics: nextCharacteristics ?? prev },
                      STORED_COLUMN.morale,
                      morale
                  )
                : undefined;

        const updated = await db.character.update({
            where: { id: character.id },
            data: {
                ...rest,
                characteristics: (stored?.characteristics ??
                    nextCharacteristics) as Prisma.InputJsonValue | undefined,
                backgroundChoices: undefined,
                backgroundFeatPicks: undefined,
                classes:
                    classes === undefined ? undefined : toInputJson(classes),
                avatar,
                level: computed.finalLevel,
                ...(computed.abilityScores ?? {}),
                ...(computed.spellSlots && {
                    spellSlots: computed.spellSlots as Prisma.InputJsonValue,
                }),
                ...(restoredSlots && {
                    spellSlots: restoredSlots as Prisma.InputJsonValue,
                }),
                immunities:
                    data.immunities !== undefined
                        ? (data.immunities as Prisma.InputJsonValue)
                        : (character.immunities as
                              | Prisma.InputJsonValue
                              | undefined),
                ...classesData,
                ...computed.columnResets,
                ...(computed.seenLevel !== undefined && {
                    seenLevel: computed.seenLevel,
                }),
                ...(fromClasses && { level: finalLevel }),
                ...(choiceFields ?? {}),
                ...(classSeenLevel !== undefined && {
                    seenLevel: classSeenLevel,
                }),
            },
            include: { user: { select: PUBLIC_USER_SELECT }, inventory: true },
            omit: { notes: true },
        });

        if (computed.finalLevel < character.level)
            for (const reset of systemLevelResetWriters(rules))
                await reset(db, character.id);

        return updated;
    };
}

export type PatchWriteCtx = {
    gate: Gate;
    data: Extract<
        Awaited<ReturnType<typeof editableData>>,
        { data: unknown }
    >['data'];
    resolved: Awaited<ReturnType<typeof resolveClasses>>;
    computed: Awaited<ReturnType<typeof computeUpdate>>['computed'];
    writeUpdate: ReturnType<typeof updateWriter>;
    system: ReturnType<typeof ruleSystemOf>;
    changesBackground: boolean;
    guardsLedger: boolean;
};

import type { Prisma } from '@prisma/client';

import type { Campaign, CharacterRecord, Parsed } from './types';

import { levelResetColumns } from '@/lib/server/characters/core/level-resets';
import { keepNotesWithAuthor } from '@/lib/server/characters/private-notes';
import { systemLevelResetWriters } from '@/lib/server/systems/registry';
import type { HeroColumns } from '@/lib/server/systems/types';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { seenLevelOnLevelChange } from '@/lib/utils/characters/seen-level';
import {
    settleOwnStarts,
    withSentStarts,
} from '@/lib/utils/rules/scales/own-start';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { splitColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import {
    keepStoredColumns,
    STORED_COLUMN,
    storedColumnUpdate,
} from '@/lib/utils/rules/systems/columns/stored-columns';

interface CharacterWrite {
    rules: Campaign['rules'];
    current: CharacterRecord;
    /** Characteristics of the row under the lock */
    stored: unknown;
    data: Parsed;
    avatar: string | null | undefined;
    hero: HeroColumns | undefined;
    level: number;
    /** Characteristics merged with the ledger; they win over the body */
    characteristics: unknown;
}

function mergedCharacteristics(
    { rules, stored, hero, data, characteristics }: CharacterWrite,
    body: Record<string, unknown>
) {
    const kept = (value: unknown) =>
        value === undefined ? undefined : keepStoredColumns(value, stored);

    const system = ruleSystemOf(rules);

    const { persisted } = system.characteristics;

    const built =
        kept(characteristics) ??
        splitColumnView({ ...body, ...hero }, system, stored).characteristics ??
        (persisted ? kept(data.characteristics) : undefined);

    const next =
        (!persisted && withSentStarts(built ?? stored, data.characteristics)) ||
        built;

    const column = STORED_COLUMN.morale;

    const value = data[column];

    if (typeof value !== 'number') return next;

    return (
        storedColumnUpdate({ characteristics: next ?? stored }, column, value)
            ?.characteristics ?? next
    );
}

const nextCharacteristics = (
    input: CharacterWrite,
    body: Record<string, unknown>
) => settleOwnStarts(mergedCharacteristics(input, body), input.stored);

export async function writeCharacter(
    tx: Prisma.TransactionClient,
    input: CharacterWrite
) {
    const { rules, current, data, avatar, hero, level } = input;

    // The hero build of the system returns these as columns; without one they are not stored.
    const {
        systemBaseline: _baseline,
        morale: _morale,
        classes: _classes,
        spellSlots: _slots,
        spellcastingAbility: _ability,
        backgroundId: _background,
        backgroundChoices: _choices,
        backgroundFeatPicks: _picks,
        _base,
        ...body
    } = data;

    const lowered = hero?.level === undefined && level < current.level;

    const seenLevel = seenLevelOnLevelChange(
        current.level,
        level,
        current.seenLevel ?? null
    );

    if (
        body.controlledBy !== undefined &&
        body.controlledBy !== current.controlledBy
    )
        await keepNotesWithAuthor(tx, current.id, current.controlledBy);

    const updated = await tx.character.update({
        where: { id: current.id },
        data: {
            ...body,
            characteristics: nextCharacteristics(input, body) as
                | Prisma.InputJsonValue
                | undefined,
            avatar,
            level,
            ...hero,
            immunities: (data.immunities ?? current.immunities) as
                | Prisma.InputJsonValue
                | undefined,
            ...(lowered &&
                levelResetColumns({ from: current.level, to: level })),
            ...(seenLevel !== undefined && { seenLevel }),
        },
        include: { user: { select: PUBLIC_USER_SELECT }, inventory: true },
    });

    if (lowered)
        for (const reset of systemLevelResetWriters(rules))
            await reset(tx, current.id);

    return updated;
}

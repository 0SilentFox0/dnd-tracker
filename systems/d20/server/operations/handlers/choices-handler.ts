import {
    withClassPicks,
    withClassSubclasses,
} from '../../../rules/choices/picks';
import { loadChoiceRefs } from '../../hero/choice-refs';
import {
    characterClassMode,
    resolveCharacterChoices,
} from '../../hero/resolve-choices';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { CharacterStatus } from '@/lib/constants/characters';
import { characteristicsPatch } from '@/lib/server/characters/core/characteristics-patch';
import {
    assertNotInActiveBattle,
    type CharacterGate,
    ContentError,
    lockCharacters,
    prisma,
    writeCharacterLog,
} from '@/lib/server/systems/kit';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { mergeBackground } from '@/systems/d20/rules/backgrounds/selection';
import type { ChoiceRefs } from '@/lib/utils/characters/choices/owners';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { validateClassEntries } from '@/systems/d20/rules/classes/application';
import { subclassesLabel } from '@/systems/d20/rules/classes/derive';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    columnViewDto,
    withColumnView,
} from '@/lib/utils/rules/systems/column-view';
import { resolveClassEntries } from '@/lib/utils/characters/class-entries';
import type { ChoicesBody } from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

/** Class entries with the picks and new subclasses of the body; `label` is set only when a subclass was added */
function classesAfter(
    before: CharacterClassEntry[],
    body: ChoicesBody,
    { classesById }: Pick<ChoiceRefs, 'classesById'>
): { classes: CharacterClassEntry[]; label?: string | null } {
    const classes = body.classChoices
        ? withClassPicks(before, body.classChoices)
        : before;

    if (!body.classSubclasses) return { classes };

    const subclassed = withClassSubclasses(classes, body.classSubclasses);

    if (!subclassed)
        throw new ContentError(API_ERRORS.SUBCLASS_ALREADY_SET, 422);

    const added = subclassed.filter(
        (e, i) => e.subclassId && !classes[i].subclassId
    );

    if (added.length === 0) return { classes };

    const invalid = validateClassEntries(added, classesById, Infinity);

    if (invalid)
        throw new ContentError(invalid.error, 422, undefined, invalid.params);

    return {
        classes: subclassed,
        label: subclassesLabel(resolveClassEntries(subclassed, classesById)),
    };
}

export async function saveCharacterChoices(
    { access, character }: CharacterGate,
    body: ChoicesBody
) {
    if (!access.isDM && !access.campaign.allowPlayerEdit)
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    if (!access.isDM && character.status === CharacterStatus.PENDING)
        throw new ContentError(API_ERRORS.DRAFT_EDIT_VIA_DRAFT, 403);

    await assertNotInActiveBattle(character.campaignId, [character.id]);

    const { rules } = access.campaign;

    return prisma.$transaction(async (tx) => {
        await lockCharacters(tx, [character.id]);

        const stored = await tx.character.findUnique({
            where: { id: character.id },
        });

        if (!stored)
            throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

        const row = withColumnView(stored, ruleSystemOf(rules));

        const before = choicesStateOf(row);

        const refs = await loadChoiceRefs(row.campaignId, row.race, {
            classMode: characterClassMode(rules, before.classes),
            backgroundIds: [before.backgroundId, body.backgroundId],
            db: tx,
        });

        const { classes, label } = classesAfter(before.classes, body, refs);

        const after = {
            ...mergeBackground(before, body),
            raceChoices: body.raceChoices ?? before.raceChoices,
            feats: body.feats ?? before.feats,
            classes,
        };

        const resolved = await resolveCharacterChoices({
            campaignId: row.campaignId,
            rules,
            isDM: access.isDM,
            character: row,
            before,
            after,
            refs,
        });

        if (!resolved.ok) throw resolved.error;

        const updated = await tx.character.update({
            where: { id: row.id },
            data: {
                ...resolved.fields,
                ...characteristicsPatch(
                    resolved.fields,
                    ruleSystemOf(rules),
                    row.characteristics
                ),
                ...(label !== undefined && { subclass: label }),
            },
            include: { user: { select: PUBLIC_USER_SELECT }, inventory: true },
            omit: { notes: true },
        });

        const scores = Object.fromEntries(
            ABILITY_KEYS.flatMap((k) =>
                typeof resolved.fields[k] === 'number'
                    ? [[k, resolved.fields[k]]]
                    : []
            )
        );

        await writeCharacterLog(tx, [
            {
                campaignId: row.campaignId,
                characterId: row.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.CHOICES_EDIT,
                data: { before, after: resolved.state, scores },
            },
        ]);

        return columnViewDto(updated, ruleSystemOf(rules));
    });
}

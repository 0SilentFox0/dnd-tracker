import { API_ERRORS } from '@/lib/constants/api-errors';
import { scenarioSectionPatchSchema } from '@/lib/schemas/campaign/scenario';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import {
    moveRow,
    moveSection,
    removeRow,
    removeSection,
    updateSection,
} from '@/lib/utils/scenario/structure';
import type { ScenarioContent } from '@/types/campaign/scenario';

export function transformScenarioContent(
    content: ScenarioContent,
    operation: string,
    input: {
        sectionId: string;
        rowId?: string;
        direction?: -1 | 1;
        played?: boolean;
        revealed?: boolean;
    }
): ScenarioContent {
    const section = content.sections.find((s) => s.id === input.sectionId);

    if (!section)
        throw new ContentError(API_ERRORS.SCENARIO_SECTION_NOT_FOUND, 404);

    if (
        operation.startsWith('row.') &&
        !section.rows.some((r) => r.id === input.rowId)
    )
        throw new ContentError(API_ERRORS.ASSISTANT_ROW_NOT_FOUND, 404);

    if (operation === 'section.delete')
        return removeSection(content, input.sectionId);

    const direction = () => {
        if (input.direction !== 1 && input.direction !== -1)
            throw new ContentError(API_ERRORS.INVALID_BODY, 400);

        return input.direction;
    };

    const rowId = () => {
        if (!input.rowId)
            throw new ContentError(API_ERRORS.ASSISTANT_ROW_NOT_FOUND, 404);

        return input.rowId;
    };

    if (operation === 'section.move')
        return moveSection(content, input.sectionId, direction());

    if (operation === 'row.delete')
        return removeRow(content, input.sectionId, rowId());

    if (operation === 'row.move')
        return moveRow(content, input.sectionId, rowId(), direction());

    if (operation === 'section.patch') {
        const patch = parseInput(scenarioSectionPatchSchema, input);

        return updateSection(content, input.sectionId, {
            ...(patch.played !== undefined && { played: patch.played }),
            ...(patch.revealed !== undefined && {
                revealedAt: patch.revealed ? new Date().toISOString() : null,
            }),
        });
    }

    throw new ContentError(API_ERRORS.ASSISTANT_UNKNOWN_SCENARIO_ACTION, 400);
}

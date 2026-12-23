import type { ZodType } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import {
    contentImportSchema,
    deleteSpellsByLevelSchema,
    importUnitsSchema,
    reorderTracksSchema,
    sourceSyncApplySchema,
    sourceSyncQuerySchema,
} from '@/lib/schemas';
import { OwnerKind } from '@/lib/utils/abilities/read';
import type { ActorNeed } from '@/lib/utils/api/actor';
import { NEED } from '@/lib/utils/api/need';
import { IMPORT_KINDS } from '@/lib/utils/content/import/kinds';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';

export type OperationResponse = 'item' | 'list' | 'ok' | 'object' | 'csv';

export interface ContentOperation {
    id: string;
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    path: string;
    summary: string;
    description: string;
    tag: string;
    need: ActorNeed;
    body?: ZodType;
    invalidBody?: string;
    maxBodyBytes?: number;
    query?: ZodType;
    response: OperationResponse;
    errors?: readonly (409 | 422)[];
    pathEnums?: Record<string, readonly string[]>;
}

type OperationRow = Omit<ContentOperation, 'id'>;

const defineOperations = <T extends Record<string, OperationRow>>(rows: T) =>
    Object.fromEntries(
        Object.entries(rows).map(([id, row]) => [id, { ...row, id }])
    ) as { [K in keyof T & string]: T[K] & { id: K } };

const OPERATION_ROWS = {
    'rules.get': {
        method: 'GET',
        path: '/rules',
        summary: 'Campaign rules',
        description: 'The full campaign ruleset, defaults included.',
        need: NEED.read('member'),
        response: 'object',
        tag: 'Campaign',
    },
    'rules.update': {
        method: 'PATCH',
        path: '/rules',
        summary: 'Update rules',
        description:
            'Partial rules patch; fields not given stay as they were. removeCustomConditions — keys of custom conditions to delete (custom:<slug>); 409 if a condition is still used in battles, spells or units. system.modules — the complete list of enabled add-on modules (422 for an invalid set; 409 during an active battle; 409 when a module that changes hero calculation is switched in a campaign with characters, unless confirm: true).',
        need: NEED.write,
        body: RulesetPatchSchema,
        response: 'object',
        errors: [409, 422],
        invalidBody: API_ERRORS.INVALID_RULES,
        tag: 'Campaign',
    },
    'rules.condition-usage': {
        method: 'GET',
        path: '/rules/custom-conditions/{slug}/usage',
        summary: 'Where a custom condition is used',
        description:
            'Battles (prepared and active, with participants), spells and units that mention the custom condition custom:<slug>. A condition can be deleted only when all lists are empty.',
        need: NEED.read('dm'),
        response: 'object',
        tag: 'Campaign',
    },
    'campaign.export': {
        method: 'GET',
        path: '/export',
        summary: 'Export bundle',
        description:
            'All campaign content and rules as one JSON — a backup or the base of a template.',
        need: NEED.read('dm'),
        response: 'object',
        tag: 'Campaign',
    },
    'source.diff': {
        method: 'GET',
        path: '/source-sync',
        summary: 'Source changes',
        description:
            'Difference between the campaign and the template (or campaign) it was created from: new, updated, conflicting and deleted records, rules by mechanic, settings. query scope limits it to one table.',
        need: NEED.read('dm'),
        query: sourceSyncQuerySchema,
        response: 'object',
        tag: 'Campaign',
    },
    'source.apply-safe': {
        method: 'POST',
        path: '/source-sync/apply-safe',
        summary: 'Apply safe source updates',
        description:
            'Takes every new and updated item from the source in one step; items with local edits (conflicts), deletions and ignored items are left untouched. Returns the applied count.',
        need: NEED.write,
        response: 'object',
        tag: 'Campaign',
    },
    'source.apply': {
        method: 'POST',
        path: '/source-sync',
        summary: 'Apply source changes',
        description:
            'apply — diff items (scope, key, sourceHash) to take from the source; dependencies are added automatically. ignore — hide items until the source changes again. 409 — the source changed, take a fresh diff.',
        need: NEED.write,
        body: sourceSyncApplySchema,
        maxBodyBytes: BODY_LIMITS.sourceSync,
        response: 'object',
        errors: [409],
        tag: 'Campaign',
    },
    'template.publish': {
        method: 'POST',
        path: '/template/publish',
        summary: 'Publish template version',
        description:
            'Template only. Stores the current template content as a new immutable version that campaigns created from it read through. Unchanged content publishes nothing; returns the version and added, changed and removed row counts.',
        need: NEED.writeAll,
        response: 'object',
        tag: 'Campaign',
    },
    'spells.remove-from-group': {
        method: 'POST',
        path: '/spells/{spellId}/remove-from-group',
        summary: 'Remove spell from group',
        description: 'Detaches the spell from its school of magic.',
        need: NEED.write,
        response: 'item',
        tag: 'Spells',
    },
    'spell-groups.remove-all-spells': {
        method: 'POST',
        path: '/spells/groups/{groupId}/remove-all-spells',
        summary: 'Clear school',
        description:
            'Detaches all spells from the school of magic; the spells themselves stay.',
        need: NEED.write,
        response: 'ok',
        tag: 'Schools of magic',
    },
    'spells.delete-by-level': {
        method: 'DELETE',
        path: '/spells/delete-by-level',
        summary: 'Delete spells of a level',
        description: 'UI only.',
        need: NEED.writeAll,
        body: deleteSpellsByLevelSchema,
        response: 'ok',
        tag: 'Spells',
    },
    'units.import': {
        method: 'POST',
        path: '/units/import',
        summary: 'Import units',
        description: 'Bulk add/update of units by name; returns a report.',
        need: NEED.write,
        body: importUnitsSchema,
        maxBodyBytes: BODY_LIMITS.contentImport,
        response: 'object',
        tag: 'Units',
    },
    'content.import': {
        method: 'POST',
        path: '/content-import/{kind}',
        summary: 'Import content',
        description:
            'Bulk import of up to 500 rows of the given kind. mode: create (duplicate name — row error) | update (update by name, otherwise create) | skip (skip existing); dryRun — validation only. References — by name or id in this campaign. Response: status and errors per row, counts. Valid rows are written, invalid ones go to the report.',
        need: NEED.write,
        body: contentImportSchema,
        maxBodyBytes: BODY_LIMITS.contentImport,
        response: 'object',
        pathEnums: { kind: IMPORT_KINDS },
        tag: 'Import and export',
    },
    'content.import-example': {
        method: 'GET',
        path: '/content-import/{kind}/example.csv',
        summary: 'Import CSV example',
        description:
            'CSV with the field headers of the given kind and two example rows; references are filled with the name of the first existing record of the campaign.',
        need: NEED.read('dm'),
        response: 'csv',
        pathEnums: { kind: IMPORT_KINDS },
        tag: 'Import and export',
    },
    'content.export': {
        method: 'GET',
        path: '/content-export/{kind}',
        summary: 'Export CSV',
        description:
            'All records of the given kind in import format: headers are field labels, references are names, nested data is JSON in a cell. A changed file imports back (mode update).',
        need: NEED.read('dm'),
        response: 'csv',
        pathEnums: { kind: IMPORT_KINDS },
        tag: 'Import and export',
    },
    'tracks.reorder': {
        method: 'PUT',
        path: '/tracks/order',
        summary: 'Track order',
        description: 'The full list of campaign track ids in the new order.',
        need: NEED.write,
        body: reorderTracksSchema,
        response: 'list',
        tag: 'Battle music',
    },
    'abilities.sources': {
        method: 'GET',
        path: '/abilities/sources',
        summary: 'Ability owners',
        description:
            'List of skills, races, artifacts, sets, units, classes and feats (kind, id, name) — sources for copying abilities.',
        need: NEED.read('dm'),
        response: 'object',
        tag: 'Campaign',
    },
    'abilities.get': {
        method: 'GET',
        path: '/abilities/{kind}/{ownerId}',
        summary: 'Owner abilities',
        description:
            'Abilities of one owner; kind: skill | race | artifact | artifactSet | unit | class | feat.',
        need: NEED.read('dm'),
        response: 'object',
        pathEnums: { kind: Object.values(OwnerKind) },
        tag: 'Campaign',
    },
} satisfies Record<string, OperationRow>;

export const CONTENT_OPERATIONS = defineOperations(OPERATION_ROWS);

/** Core operations only; module operations come from `module-operations.ts` */
export const CORE_CONTENT_OPERATION_LIST: ContentOperation[] =
    Object.values(CONTENT_OPERATIONS);

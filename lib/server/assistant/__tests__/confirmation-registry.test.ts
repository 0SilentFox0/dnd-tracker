import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ASSISTANT_ACTIONS } from '@/lib/server/assistant/action-definitions';
import type { ConfirmationRule } from '@/lib/server/assistant/types';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';

const ids = (domain: string, operations: string) =>
    operations
        .trim()
        .split(/\s+/)
        .map((operation) => `${domain}.${operation}`);

const kinds = Object.entries(CONTENT_RESOURCES).flatMap(([kind, resource]) =>
    resource ? [{ kind, bulk: !!resource.removeAll }] : []
);

/** A new write action fails this test until its rule is chosen here: `standard` runs at once in `auto`. */
const DECLARED: Record<ConfirmationRule, string[]> = {
    'campaign-settings': [
        ...ids('campaign', 'settings instructions.set'),
        'rules.update',
        'rules.propose-mechanic',
    ],
    'new-campaign': ids('campaign', 'create clone template.save'),
    always: [
        ...kinds.flatMap(({ kind, bulk }) =>
            ids(`content.${kind}`, bulk ? 'delete delete-all' : 'delete')
        ),
        ...ids('campaign', 'members.remove template.update delete'),
        'template.publish',
        'spells.delete-by-level',
        'spell-groups.remove-all-spells',
        'skill-trees.save',
        ...ids(
            'scenario',
            'propose-edit save restore delete section.delete row.delete'
        ),
        ...ids(
            'characters',
            `patch delete delete-all goals tokens.delete choices resources
             inventory.patch stash.apply progression.unlearn progression.reset`
        ),
        ...ids('battles', 'delete clear-history reset rollback'),
        ...ids('show', 'decks.delete generate discard'),
        ...ids('world', 'maps.delete markers.delete travel enter exit rest'),
    ],
    standard: [
        ...kinds.flatMap(({ kind }) => ids(`content.${kind}`, 'create update')),
        'source.apply',
        'source.apply-safe',
        'spells.remove-from-group',
        'units.import',
        'content.import',
        'tracks.reorder',
        'skills.duplicate',
        ...ids(
            'scenario',
            'legacy-proposal create meta section.patch section.move row.move'
        ),
        ...ids(
            'characters',
            `create review notes tokens.create transfer rest experience roll
             progression.seen-level progression.learn level-up hit-dice
             arcane-recovery inspiration advance advance.undo career.set
             career.advance career.revert career.trapping corruption.grant
             corruption.undo pending.settle downtime.set downtime.period
             downtime.period.undo`
        ),
        ...ids(
            'battles',
            `create patch audio ability-action add-participant attack aura-zone
             bonus-action complete conditions core-action initiative-reorder
             initiative-roll legendary map-door-toggle map-edge-remove map-fog map-light
             map-look map-motion map-move-color map-terrain map-update map-walls
             map-weather maze maze-mark move next-turn
             participants.patch plan-resolve plan-update refresh-sources
             reveal-participant scale-units sensor-move spell start swap-gear
             unit-control zone-move`
        ),
        ...ids('show', 'command decks.create decks.save decks.scene'),
        ...ids(
            'world',
            `maps.create maps.update markers.create markers.update notes.create
             notes.update notes.delete`
        ),
    ],
};

describe('assistant confirmation registry', () => {
    it('every write action has a declared confirmation rule', () => {
        const actual = ASSISTANT_ACTIONS.flatMap((action) =>
            action.effect === 'write' || action.effect === 'paid'
                ? [[action.id, action.confirmation] as const]
                : []
        );

        const declared = Object.entries(DECLARED).flatMap(([rule, actions]) =>
            actions.map((id) => [id, rule] as const)
        );

        expect(Object.fromEntries(actual)).toEqual(
            Object.fromEntries(declared)
        );
        expect(declared).toHaveLength(actual.length);
    });

    it('paid actions are never left to auto', () => {
        for (const action of ASSISTANT_ACTIONS)
            if (action.effect === 'paid')
                expect(action.confirmation, action.id).toBe('always');
    });
});

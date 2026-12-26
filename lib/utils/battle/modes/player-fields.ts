import type { MapModeKey } from '@/lib/utils/battle/modes/registry';
import type { FieldRules } from '@/lib/utils/battle/view/redaction/field-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipantBattleData } from '@/types/battle';

/** What players see of the fields that map modes add to core types */
export const MODE_MAP_RULES = {
    maze: 'projected',
} satisfies FieldRules<Record<MapModeKey, unknown>>;

export const MODE_DELTA_SCENE_RULES = {
    maze: 'projected',
} satisfies Partial<FieldRules<ClientBattleDelta['scene']>>;

export const MODE_BATTLE_DATA_RULES = {
    mazeWakeRound: 'public',
} satisfies Partial<FieldRules<BattleParticipantBattleData>>;

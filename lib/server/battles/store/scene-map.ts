import type { BattleDb } from '@/lib/utils/battle/store/types';
import type { BattleMapConfig } from '@/types/battle-grid';

const CACHE_LIMIT = 16;

const known = new Map<string, { hash: string; json: string }>();

interface Row {
    hash: string | null;
    json: string | null;
    hasState: boolean;
    removedEdges: unknown;
    doors: unknown;
    fog: unknown;
}

/**
 * The map and its state in one statement. A painted map is hundreds of KB and rarely changes between actions, so
 * the database sends its text only when the hash differs from the copy kept here.
 */
export async function readSceneMap(db: BattleDb, battleId: string) {
    const cached = known.get(battleId);

    const [row] = await db.$queryRaw<Row[]>`
        SELECT md5(s.map::text) AS "hash",
               CASE WHEN md5(s.map::text) = ${cached?.hash ?? ''} THEN NULL ELSE s.map::text END AS "json",
               m."battleId" IS NOT NULL AS "hasState",
               m.removed_edges AS "removedEdges",
               m.doors AS "doors",
               m.fog AS "fog"
        FROM battle_scenes s
        LEFT JOIN battle_map_state m ON m."battleId" = s.id
        WHERE s.id = ${battleId}`;

    const json =
        row?.json ?? (row?.hash === cached?.hash ? cached?.json : undefined);

    known.delete(battleId);

    if (row?.hash && json) {
        known.set(battleId, { hash: row.hash, json });

        if (known.size > CACHE_LIMIT)
            known.delete(known.keys().next().value as string);
    }

    return {
        // parsed on every load: the engine gets a copy nobody else holds
        map: json ? (JSON.parse(json) as BattleMapConfig | null) : null,
        mapState: row?.hasState
            ? {
                  removedEdges: row.removedEdges,
                  doors: row.doors,
                  fog: row.fog,
              }
            : null,
    };
}

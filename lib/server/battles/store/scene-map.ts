import { BattleStatus } from '@/lib/constants/battle';
import type { BattleDb } from '@/lib/utils/battle/store/types';
import type { Ruleset } from '@/lib/utils/rules';
import { parseRulesCached } from '@/lib/utils/rules/schema';
import type { BattleMapConfig } from '@/types/battle-grid';

const CACHE_LIMIT = 16;

const known = new Map<string, { hash: string; json: string }>();

const knownRules = new Map<string, { hash: string; rules: Ruleset }>();

interface Row {
    hash: string | null;
    json: string | null;
    hasState: boolean;
    removedEdges: unknown;
    doors: unknown;
    fog: unknown;
    rulesHash: string | null;
    rulesJson: string | null;
}

function keep<T>(store: Map<string, T>, key: string, value: T | undefined) {
    store.delete(key);

    if (!value) return;

    store.set(key, value);

    if (store.size > CACHE_LIMIT)
        store.delete(store.keys().next().value as string);
}

/**
 * The map, its state and the rules of the battle in one statement. A painted map is hundreds of KB, rules with
 * critical tables are tens, and both rarely change between actions: the database sends their text only when the
 * hash differs from the copy kept here.
 *
 * The rules are the copy of a started battle (with the campaign's `system` for one taken before rules had it),
 * else the live rules of the campaign.
 */
export async function readSceneDocs(db: BattleDb, battleId: string) {
    const cached = known.get(battleId);

    const cachedRules = knownRules.get(battleId);

    const [row] = await db.$queryRaw<Row[]>`
        SELECT md5(s.map::text) AS "hash",
               CASE WHEN md5(s.map::text) = ${cached?.hash ?? ''} THEN NULL ELSE s.map::text END AS "json",
               m."battleId" IS NOT NULL AS "hasState",
               m.removed_edges AS "removedEdges",
               m.doors AS "doors",
               m.fog AS "fog",
               md5(r.doc::text) AS "rulesHash",
               CASE WHEN md5(r.doc::text) = ${cachedRules?.hash ?? ''} THEN NULL ELSE r.doc::text END AS "rulesJson"
        FROM battle_scenes s
        JOIN campaigns c ON c.id = s."campaignId"
        CROSS JOIN LATERAL (
            SELECT CASE
                WHEN s.status = ${BattleStatus.PREPARED}
                    OR s.rules IS NULL
                    OR jsonb_typeof(s.rules) = 'null' THEN c.rules
                WHEN jsonb_typeof(s.rules) = 'object'
                    AND NOT jsonb_exists(s.rules, 'system')
                    AND jsonb_exists(c.rules, 'system')
                    THEN s.rules || jsonb_build_object('system', c.rules -> 'system')
                ELSE s.rules
            END AS doc
        ) r
        LEFT JOIN battle_map_state m ON m."battleId" = s.id
        WHERE s.id = ${battleId}`;

    const json =
        row?.json ?? (row?.hash === cached?.hash ? cached?.json : undefined);

    keep(
        known,
        battleId,
        row?.hash && json ? { hash: row.hash, json } : undefined
    );

    const rules = row?.rulesJson
        ? parseRulesCached(JSON.parse(row.rulesJson))
        : row?.rulesHash === cachedRules?.hash && cachedRules
          ? cachedRules.rules
          : parseRulesCached(null);

    keep(
        knownRules,
        battleId,
        row?.rulesHash ? { hash: row.rulesHash, rules } : undefined
    );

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
        rules,
    };
}

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/api/actor', () => ({ resolveActor: vi.fn() }));

const routes = (
    import.meta as unknown as {
        glob: (
            pattern: string
        ) => Record<string, () => Promise<Record<string, unknown>>>;
    }
).glob('/app/api/campaigns/**/route.ts');

import { buildOpenApi } from '@/lib/server/content/openapi';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';

const doc = buildOpenApi();

const ops = Object.entries(doc.paths).flatMap(([path, methods]) =>
    Object.entries(methods)
        .filter(([m]) => m !== 'parameters')
        .map(([method, op]) => ({ path, method, op }))
);

const opById = (id: string) => ops.find((o) => o.op.operationId === id);

function requiredOp(id: string) {
    const found = opById(id);

    if (!found) throw Error(`Missing OpenAPI operation: ${id}`);

    return found;
}

describe('buildOpenApi', () => {
    it('OpenAPI 3.1 з bearerAuth', () => {
        expect(doc.openapi).toBe('3.1.0');
        expect(doc.components).toMatchObject({
            securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
        });
    });

    it.each(Object.values(CONTENT_RESOURCES))(
        '$kind: list/create/get/update/delete',
        (r) => {
            for (const verb of ['list', 'create', 'get', 'update', 'delete'])
                expect(opById(`${r.kind}.${verb}`)).toBeDefined();
        }
    );

    it('усі операції не-sessionOnly є, sessionOnly — немає', () => {
        for (const op of Object.values(CONTENT_OPERATIONS))
            expect(Boolean(opById(op.id))).toBe(!op.need.sessionOnly);
    });

    it('масового DELETE колекції немає', () => {
        for (const r of Object.values(CONTENT_RESOURCES))
            expect(
                doc.paths[`/api/campaigns/{id}${r.path}`]
            ).not.toHaveProperty('delete');
    });

    it('кожна операція має x-scopes і operationId; scope читання/запису відповідає методу ресурсу', () => {
        for (const { op } of ops) expect(op['x-scopes']).toHaveLength(1);
        expect(requiredOp('units.list').op['x-scopes']).toEqual([
            'content:read',
        ]);
        expect(requiredOp('units.create').op['x-scopes']).toEqual([
            'content:write',
        ]);
        expect(requiredOp('abilities.get').op['x-scopes']).toEqual([
            'content:read',
        ]);
    });

    it('шляхи документа відповідають route.ts з тим самим методом', async () => {
        for (const { path, method } of ops) {
            const staticFile = `/app${path.replace(/\{(\w+)\}/g, '[$1]')}/route.ts`;

            const file = routes[staticFile]
                ? staticFile
                : '/app/api/campaigns/[id]/[kind]/[[...rest]]/route.ts';

            expect(routes[file], file).toBeDefined();
            expect(
                typeof (await routes[file]())[method.toUpperCase()],
                `${method} ${file}`
            ).toBe('function');
        }
    });

    it('здібності йдуть через $ref, документ компактний', () => {
        const json = JSON.stringify(doc);

        expect(JSON.stringify(doc.components.schemas.UnitsCreate)).toContain(
            '#/components/schemas/Ability'
        );
        expect(
            json.match(/"trigger":\{"\$ref":"#\/components\/schemas\/Trigger"/g)
                ?.length ?? 0
        ).toBeLessThanOrEqual(1);
        expect(json.length).toBeLessThan(242_100); // P13 ability/spell effect fields; P12 ability/spell effect fields measured 241.06 KB; 11d T21 zone illusion/seenThroughBy/revealOnTrigger + study action ~0.27 KB, measured 238.34 KB; 11d T20 zone gas/burnsOn/steer + disperseZones map effect ~0.86 KB, measured 238.08 KB; 11d T19 zone blocksTeleport(dir/save/who) + blocksSpells(maxLevel) ~0.49 KB, measured 237.22 KB; 11d T18 indifferent marker + suppressConditions in chooseOne (+immune) + dealDamage.fall + noFallDamage flag + grantCast movement/moveFeet + inline teleportSelf + summonInline count ability ~0.87 KB, measured 236.73 KB; 11d T16+T17 saveEnds when/by + endsOn outOfSight/endsMinFeet + onSuccessEffects + revealed.to/creatureTypeAs/noRestBenefit flags + rollModifier.checkAbility ~1.15 KB, measured 235.86 KB; merge main: class proficiencies.half ~0.05 KB; 11d T14 spellImmunity maxLevel/upcastLevel + randomOf.perTarget + sheetEffect restBenefit/heal/upcastHeal ~0.36 KB, measured 234.71 KB; 11d T13 no_free_attacks marker + spellFailure flag + weaponOverride.extraDamageType ~0.45 KB, measured 234.35 KB; 11d T11+T12 free zone move + targetCreatureType.who + targetHasCondition.bySelf + endsOn ownAction + d20Grapple ~0.63 KB, measured 233.89 KB; 11d T10 linkedToCondition on flag subset/modifyStat/grantAbility/dot + dot.tick ~1.28 KB, measured 233.26 KB; 11d T9 save dc/autoFail + vsConditions + cureSave ~0.3 KB, measured 231.98 KB; 11d T8 chooseOne grantCast option + inline upcastDice/cantripScaling ~1.62 KB, measured 231.68 KB; 11d T7 hitRider onHit/extraVs/saveModeIf ~0.59 KB, measured 230.06 KB; 11d T6 cleanse filter + heal upcast/pool ~0.27 KB, measured 229.47 KB; 11c2 TER-1 biome (map biome + flag terrain) + riposte/reactionStrike kinds ~0.15 KB, measured 229.14 KB; 11c2 talent kinds (drilled, warWizard, beatBlade, disarm, distract) + beaten/distracted markers ~0.1 KB, measured 229.02 KB; 11c2 wfrpFortuneMax ~0.3 KB, measured 228.95 KB; 11c2 wfrpSessionPower ~0.03 KB, measured 228.63 KB; 11c2 wfrpSpellPick ~0.5 KB, measured 228.2 KB; 11c system effect kinds shared via $ref in Effect/SpellEffect (-4.3 KB), measured 227.7 KB; 11c wfrpAdvanceMod + magicResistance + testMod exceptSpec ~0.75 KB; 11c talent kinds + coinsMult ~0.2 KB; 11c wfrpFearless + downtime healWounds ~0.4 KB; 11c TAL-1 talent kinds ~0.2 KB; 11c wfrpAttackModFloor + wfrpWeaponFlaw + wfrpDamageBonus ~2.55 KB; 11c wfrpConditionGuard ~0.95 KB; 11c wfrpTestMod when + unitsSl ~0.08 KB; 11b2 targeting filter downed ~0.04 KB; 11b2 blocksMissiles ~0.15 KB; 11b2 wfrpInvisible + wfrpAttackGate ~0.6 KB; 11b2 wfrpMartyr + corrosiveBlood ~0.3 KB; 11b2 summon at ~0.04 KB; 11b2 cast-time SL fields (teleport feet, summon count, maxTargets) ~0.13 KB; 11b2 wfrpSlay + grant onSuccess + slPenaltyPer ~0.45 KB; 11b wfrpDenyAdvantage + wfrpPassion slAfterKill + weapon onHit ~0.6 KB; 11b wfrpSuffocate + wfrpChannelGain + castMod rangeFt + ward fire ~0.8 KB; 11b anchoredZone radius cast + applyCondition strength ~0.15 KB; 11b wfrpArmourWear + onlyAtZero + ifClean ~0.2 KB; 11a wfrpCleanse ~0.95 KB; 10d wfrpSpellList + wfrpDowntimeMod ~2 KB; 10c map effects ~2 KB; 10a utility mode enum ~0.5 KB; 5h-1 trait effects ~1.4 KB, 5h-2 rules.tables ~7.2 KB, 5h-4 downtime actions, 5h-3 mutation slots ~2 KB, 5h-3 corruption actions ~0 KB (total ~193.7 KB), 9b weaponOverride ~1.2 KB, 9b wfrpWeaponQuality ~1.4 KB, 8a zone/terrain fields + suppressConditions ~7 KB
    });

    it('query-параметри spells?ids і skills?mainSkillId', () => {
        expect(requiredOp('spells.list').op.parameters).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: 'ids', in: 'query' }),
            ])
        );
        expect(requiredOp('skills.list').op.parameters).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: 'mainSkillId', in: 'query' }),
            ])
        );
    });

    it('треки через API — лише YouTube', () => {
        const body = JSON.stringify(requiredOp('tracks.create').op.requestBody);

        expect(body).toContain('TracksApiCreate');
        expect(doc.components.schemas).not.toHaveProperty('TracksCreate');
        expect(
            JSON.stringify(doc.components.schemas.TracksApiCreate)
        ).not.toContain('"file"');
    });

    it('усі $ref ведуть на наявні компоненти', () => {
        const refs = [
            ...JSON.stringify(doc).matchAll(
                /"\$ref":"#\/components\/schemas\/([^"]+)"/g
            ),
        ].map((m) => m[1]);

        for (const id of new Set(refs))
            expect(doc.components.schemas, id).toHaveProperty([id]);
    });

    it('помилки йдуть через components.responses, усі $ref резолвляться', () => {
        const refs = [
            ...JSON.stringify(doc.paths).matchAll(
                /"\$ref":"#\/components\/responses\/([^"]+)"/g
            ),
        ].map((m) => m[1]);

        expect(refs.length).toBeGreaterThan(100);

        for (const id of new Set(refs))
            expect(doc.components.responses, id).toHaveProperty([id]);

        expect(JSON.stringify(doc.paths)).not.toContain(
            'Немає або недійсний токен'
        );
        expect(doc.components.parameters).toHaveProperty('CampaignId');
    });

    it('коди помилок ресурсу лише на create/update; 404 не на list/create', () => {
        for (const verb of ['list', 'get'])
            expect(requiredOp(`races.${verb}`).op.responses).not.toHaveProperty(
                '409'
            );

        expect(requiredOp('races.create').op.responses).toHaveProperty('409');
        expect(requiredOp('races.update').op.responses).toHaveProperty('409');
        for (const kind of ['classes', 'feats', 'backgrounds'])
            expect(requiredOp(`${kind}.delete`).op.responses).toHaveProperty(
                '409'
            );
        expect(requiredOp('artifacts.create').op.responses).toHaveProperty(
            '422'
        );
        expect(requiredOp('skill-trees.save').op.responses).toHaveProperty(
            '409'
        );
        expect(requiredOp('artifacts.get').op.responses).not.toHaveProperty(
            '422'
        );
        expect(requiredOp('units.list').op.responses).not.toHaveProperty('404');
        expect(requiredOp('units.create').op.responses).not.toHaveProperty(
            '404'
        );
        expect(requiredOp('units.get').op.responses).toHaveProperty('404');
    });

    it('abilities.get: kind — enum власників; skill-trees під тегом «Skills»; ids має опис', () => {
        const kind = (
            requiredOp('abilities.get').op.parameters as {
                name: string;
                schema: { type: string; enum: string[] };
            }[]
        ).find((p) => p.name === 'kind');

        expect(kind?.schema.type).toBe('string');
        expect([...(kind?.schema.enum ?? [])].sort()).toEqual(
            [
                'skill',
                'race',
                'class',
                'artifact',
                'artifactSet',
                'unit',
                'feat',
            ].sort()
        );
        expect(requiredOp('skill-trees.save').op.tags).toEqual(['Skills']);
        expect(requiredOp('skill-trees.list').op.tags).toEqual(['Skills']);
        expect(requiredOp('spells.list').op.parameters).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    name: 'ids',
                    schema: expect.objectContaining({
                        description: expect.any(String),
                    }),
                }),
            ])
        );
    });
});

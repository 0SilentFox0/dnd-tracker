import { spellRefs } from './monster-attacks';
import { ABILITIES } from './shared';

import type { AbilityKey } from '@/lib/constants/abilities';
import type {
    CompendiumRef,
    Edition,
} from '@/lib/server/systems/kit/compendium';
import { clamp } from '@/lib/utils/common/clamp';
import { array, num, object, str } from '@/lib/utils/common/records/json-read';
import type { UnitSpellcasting } from '@/types/content/units';

interface Grant {
    name: string;
    source: string;
    perBattle?: number;
    castLevel?: number;
    dc?: number;
}

export interface Casting {
    config: UnitSpellcasting;
    refs: CompendiumRef[];
    approximate: boolean;
    unresolved: string[];
}

const defaultSource = (edition: Edition) =>
    edition === 'one' ? 'XPHB' : 'PHB';

export class CastingBuilder {
    private grants: Grant[] = [];

    private config: Omit<UnitSpellcasting, 'spells'> = {};

    private approximate = false;

    private unresolved: string[] = [];

    constructor(private edition: Edition) {}

    private header(text: string) {
        const ability =
            /spellcasting ability is (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)|using (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) as (?:its |the )?spellcasting ability/i.exec(
                text
            );

        const dc = /\{@dc (\d+)\}|spell save DC (?:is )?(\d+)/i.exec(text);

        const attack = /\{@hit (-?\d+)\} to hit with spell attacks/i.exec(text);

        this.config.ability ??= (
            ability?.[1] ?? ability?.[2]
        )?.toLowerCase() as AbilityKey | undefined;
        this.config.dc ??= dc ? Number(dc[1] ?? dc[2]) : undefined;
        this.config.attackBonus ??= attack ? Number(attack[1]) : undefined;
    }

    private add(text: string, extra: Omit<Grant, 'name' | 'source'>) {
        for (const ref of spellRefs(text))
            this.grants.push({
                name: ref.name,
                source: ref.source || defaultSource(this.edition),
                ...extra,
            });
    }

    block(raw: unknown) {
        const block = object(raw);

        this.header(
            array(block.headerEntries)
                .filter((e): e is string => typeof e === 'string')
                .join(' ')
        );

        const short = str(block.ability);

        if (ABILITIES[short])
            this.config.ability ??= ABILITIES[short] as AbilityKey;

        for (const text of array(block.headerEntries))
            if (typeof text === 'string' && /^(?:At will|\d\/day)/i.test(text))
                this.inlineList(text);

        for (const spell of array(block.will))
            this.add(
                typeof spell === 'string' ? spell : str(object(spell).entry),
                {}
            );

        for (const [key, list] of Object.entries(object(block.daily))) {
            const uses = Number(key.replace(/\D/g, ''));

            for (const spell of array(list))
                this.add(
                    typeof spell === 'string'
                        ? spell
                        : str(object(spell).entry),
                    { perBattle: clamp(uses, 1, 9) }
                );
        }

        for (const [level, group] of Object.entries(object(block.spells))) {
            const { slots, spells } = object(group) as {
                slots?: number;
                spells?: unknown[];
            };

            const castLevel = Number(level);

            if (castLevel > 0 && num(slots) !== undefined)
                this.approximate = true;

            for (const spell of array(spells))
                this.add(
                    str(spell),
                    castLevel > 0
                        ? {
                              castLevel,
                              ...(num(slots) !== undefined && {
                                  perBattle: clamp(slots as number, 1, 9),
                              }),
                          }
                        : {}
                );
        }

        for (const key of [
            'rest',
            'weekly',
            'yearly',
            'charges',
            'recharge',
            'ritual',
            'constant',
        ])
            if (block[key] !== undefined)
                this.unresolved.push(`spellcasting.${key}`);
    }

    private inlineList(text: string) {
        const m = /^(at will|(\d)\/day(?: each)?)\s*:\s*(.*)$/i.exec(text);

        if (m) this.add(m[3], m[2] ? { perBattle: Number(m[2]) } : {});
    }

    action(name: string, text: string) {
        const refs = spellRefs(text);

        if (refs.length === 0 || !/\bcasts?\b/i.test(text)) return false;

        this.header(text);

        const uses = /\((\d+)\/Day\)/i.exec(name)?.[1];

        const dc = /\{@dc (\d+)\}|spell save DC (?:is )?(\d+)/i.exec(text);

        this.add(text, {
            ...(uses && { perBattle: Number(uses) }),
            ...(dc && { dc: Number(dc[1] ?? dc[2]) }),
        });

        return true;
    }

    build(): Casting | undefined {
        const seen = new Map<string, Grant>();

        for (const grant of this.grants) {
            const key = `${grant.name.toLowerCase()}|${grant.source.toLowerCase()}`;

            const prior = seen.get(key);

            if (
                !prior ||
                (prior.perBattle !== undefined && grant.perBattle === undefined)
            )
                seen.set(key, grant);
        }

        if (seen.size === 0) return;

        const grants = [...seen.values()].slice(0, 60);

        const spells = grants.map((g) => ({
            spellId: g.name,
            ...(g.perBattle !== undefined && { perBattle: g.perBattle }),
            ...(g.castLevel && { castLevel: Math.min(9, g.castLevel) }),
            ...(g.dc !== undefined && g.dc >= 5 && g.dc <= 30 && { dc: g.dc }),
        }));

        const { ability, dc, attackBonus } = this.config;

        const config: UnitSpellcasting = {
            ...(ability && { ability }),
            ...(dc !== undefined && dc >= 5 && dc <= 30 && { dc }),
            ...(attackBonus !== undefined &&
                attackBonus >= -5 &&
                attackBonus <= 20 && { attackBonus }),
            spells,
        };

        const refs = grants.map(
            (g, i): CompendiumRef => ({
                path: ['spellcasting', 'spells', i, 'spellId'],
                kind: 'spell',
                name: g.name,
                source: g.source,
                edition: this.edition,
            })
        );

        return {
            config,
            refs,
            approximate: this.approximate,
            unresolved: this.unresolved,
        };
    }
}

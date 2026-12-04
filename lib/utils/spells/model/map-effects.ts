import { z } from 'zod';

import { WEATHER_KINDS } from '@/lib/constants/battle-weather';
import {
    bounded,
    orFormula,
    SpellTargetFilterSchema,
} from '@/lib/utils/spells/model/primitives';

const AT = ['aim', 'caster', 'target'] as const;

const feet = () => orFormula(bounded('range'));

const rounds = () => orFormula(bounded('zoneRounds'));

export const RevealFogSchema = z.object({
    kind: z.literal('revealFog'),
    radiusFeet: feet(),
    rounds: rounds(),
    at: z.enum(AT).default('aim'),
});

export const RemoteSensorSchema = z.object({
    kind: z.literal('remoteSensor'),
    radiusFeet: feet().optional(),
    rounds: rounds(),
    at: z.enum(AT).default('aim'),
    move: z
        .object({ feet: feet(), by: z.enum(['action', 'bonusAction']) })
        .optional(),
});

export const ShowTokensSchema = z.object({
    kind: z.literal('showTokens'),
    radiusFeet: feet(),
    rounds: rounds(),
    at: z.enum(AT).default('aim'),
    filter: SpellTargetFilterSchema.pick({
        creatureTypes: true,
        excludeCreatureTypes: true,
        tags: true,
    }).optional(),
});

export const WEATHER_CHOICES = [...WEATHER_KINDS, 'clear'] as const;

export const SetWeatherSchema = z.object({
    kind: z.literal('setWeather'),
    weather: z.enum(WEATHER_CHOICES),
});

export const WorldTravelSchema = z.object({
    kind: z.literal('worldTravel'),
    companions: z.number().int().min(0).max(20),
});

export const MAP_EFFECT_SCHEMAS = [
    RevealFogSchema,
    RemoteSensorSchema,
    ShowTokensSchema,
    SetWeatherSchema,
    WorldTravelSchema,
] as const;

export type RevealFogEffect = z.infer<typeof RevealFogSchema>;
export type RemoteSensorEffect = z.infer<typeof RemoteSensorSchema>;
export type ShowTokensEffect = z.infer<typeof ShowTokensSchema>;
export type SetWeatherEffect = z.infer<typeof SetWeatherSchema>;
export type WorldTravelEffect = z.infer<typeof WorldTravelSchema>;

export type BattleMapEffect =
    | RevealFogEffect
    | RemoteSensorEffect
    | ShowTokensEffect
    | SetWeatherEffect;

export const BATTLE_MAP_KINDS: readonly string[] = [
    'revealFog',
    'remoteSensor',
    'showTokens',
    'setWeather',
];

export const MAP_ANCHOR_ISSUE = {
    message: 'spellEditor.validation.mapAnchor',
    path: ['effects'],
};

export const mapEffectAnchorFits = (d: {
    targeting: { kind: string };
    effects?: readonly { kind: string; at?: string }[];
}): boolean =>
    (d.effects ?? []).every((e) => {
        if (
            e.kind !== 'revealFog' &&
            e.kind !== 'remoteSensor' &&
            e.kind !== 'showTokens'
        )
            return true;

        if (e.at === 'target')
            return d.targeting.kind === 'ally' || d.targeting.kind === 'enemy';

        return e.at !== 'aim' || d.targeting.kind === 'template';
    });

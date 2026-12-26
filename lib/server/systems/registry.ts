import {
    installServerModules,
    systemServers,
    systemServerUnion,
} from './lookup';
import type { SystemServer } from './types';

import 'server-only';
import '@/lib/utils/rules/systems/registry';
import type { ModuleEntry } from '@/lib/utils/rules/systems/composition/resolve';
// <systems:generated>
import { ARTIFACTSETS_MODULE_SERVER } from '@/systems/artifactsets/server';
import { D20_MODULE_SERVER } from '@/systems/d20/server';
import { INSPIRATION_MODULE_SERVER } from '@/systems/inspiration/server';
import { MORALE_MODULE_SERVER } from '@/systems/morale/server';
import { SKILLTREES_MODULE_SERVER } from '@/systems/skilltrees/server';
import { WFRP_MODULE_SERVER } from '@/systems/wfrp/server';
import { WFRPCAREERS_MODULE_SERVER } from '@/systems/wfrpcareers/server';
import { WFRPCORRUPTION_MODULE_SERVER } from '@/systems/wfrpcorruption/server';
import { WFRPCREATION_MODULE_SERVER } from '@/systems/wfrpcreation/server';
import { WFRPDOWNTIME_MODULE_SERVER } from '@/systems/wfrpdowntime/server';
import { WFRPMAGIC_MODULE_SERVER } from '@/systems/wfrpmagic/server';
import { WFRPPSYCHOLOGY_MODULE_SERVER } from '@/systems/wfrppsychology/server';
// </systems:generated>

export * from './lookup';

export const MODULE_SERVER: Record<string, ModuleEntry<SystemServer>> = {
    // <systems:generated>
    artifactsets: ARTIFACTSETS_MODULE_SERVER,
    d20: D20_MODULE_SERVER,
    inspiration: INSPIRATION_MODULE_SERVER,
    morale: MORALE_MODULE_SERVER,
    skilltrees: SKILLTREES_MODULE_SERVER,
    wfrp: WFRP_MODULE_SERVER,
    wfrpcareers: WFRPCAREERS_MODULE_SERVER,
    wfrpcorruption: WFRPCORRUPTION_MODULE_SERVER,
    wfrpcreation: WFRPCREATION_MODULE_SERVER,
    wfrpdowntime: WFRPDOWNTIME_MODULE_SERVER,
    wfrpmagic: WFRPMAGIC_MODULE_SERVER,
    wfrppsychology: WFRPPSYCHOLOGY_MODULE_SERVER,
    // </systems:generated>
};

installServerModules(MODULE_SERVER);

export const SYSTEM_SERVER = systemServers();

export const SYSTEM_SERVER_UNION = systemServerUnion();

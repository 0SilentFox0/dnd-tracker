import { BRAND, SITE_URL } from '@/lib/constants/platform/site';

// ARD spec (github.com/ards-project/ard-spec, spec/schemas/ai-catalog.schema.json); Lighthouse reads ai-catalog.json, ARD v0.9 names ard.json
export function aiCatalog(siteUrl: string = SITE_URL) {
    const host = new URL(siteUrl).hostname.replace(/^www\./, '');

    return {
        specVersion: '1.0',
        host: {
            displayName: BRAND.name,
            documentationUrl: siteUrl,
        },
        entries: [
            {
                identifier: `urn:air:${host}:server/campaign-mcp`,
                displayName: `${BRAND.name} campaign MCP server`,
                type: 'application/mcp-server-card+json',
                description:
                    'Read and edit a D&D 5e campaign (scenario, characters, battles, world map, scene show) through MCP. Requires a per-campaign Bearer token issued by the campaign DM.',
                tags: ['dnd', 'ttrpg', 'campaign', 'combat-tracker'],
                representativeQueries: [
                    'list the characters in my D&D campaign',
                    'add a new scene to the campaign scenario',
                    'show the current battle state and initiative order',
                ],
                // MCP registry server.json shape: remote endpoint over streamable HTTP
                data: {
                    name: `${host}/campaign-mcp`,
                    description: `${BRAND.name} campaign tools over MCP`,
                    remotes: [
                        {
                            type: 'streamable-http',
                            url: `${siteUrl}/api/mcp`,
                            headers: [
                                {
                                    name: 'Authorization',
                                    description: 'Bearer <campaign API token>',
                                    isRequired: true,
                                    isSecret: true,
                                },
                            ],
                        },
                    ],
                },
            },
        ],
    };
}

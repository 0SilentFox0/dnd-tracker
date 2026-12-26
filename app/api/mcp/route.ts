import { NextResponse } from 'next/server';
import { createMcpHandler } from 'mcp-handler';

import { DATA_NOTICE } from '@/lib/ai/data-notice';
import { mcpAuditLogger } from '@/lib/ai/mcp/audit';
import { registerMcpCapabilities } from '@/lib/ai/mcp/capabilities';
import { buildToolContext } from '@/lib/ai/mcp/context';
import { boundMcpRequest } from '@/lib/ai/mcp/request';
import { refuseToken } from '@/lib/ai/mcp/token-admission';
import { registerMcpTools, toolsFor } from '@/lib/ai/tools';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { verifyBearer } from '@/lib/utils/api/access/actor';
import { bearerToken } from '@/lib/utils/api/access/bearer';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const maxDuration = 300;

// stateless: a handler per request, closed over the token's campaign
async function handler(req: Request): Promise<Response> {
    const auth = await verifyBearer(bearerToken(req), null);

    if (auth instanceof NextResponse) {
        if (auth.status === 401)
            auth.headers.set('WWW-Authenticate', 'Bearer realm="mcp"');

        return auth;
    }

    const refusal = await refuseToken(auth, {
        counted: req.method === 'POST',
    });

    if (refusal) return refusal;

    const tools = toolsFor(auth.scopes);

    if (tools.length === 0)
        return errorResponse(API_ERRORS.API_TOKEN_SCOPE_MISSING, 403);

    const bounded = await boundMcpRequest(req);

    if (bounded instanceof Response) return bounded;

    const context = buildToolContext(auth, req);

    const mcp = createMcpHandler(
        (server) => {
            registerMcpTools(server, tools, context);
            registerMcpCapabilities(server, context);
        },
        {
            serverInfo: { name: 'dnd-tracker', version: '1.0.0' },
            instructions: DATA_NOTICE,
            onEvent: mcpAuditLogger(auth.tokenId, auth.campaignId),
        }
    );

    const res = await mcp(bounded);

    if (req.method !== 'POST' || !res.body) return res;

    // SSE body is produced after return, so tool-side revalidateTag would miss the request's flush
    return new Response(await res.text(), {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
    });
}

export { handler as DELETE, handler as GET, handler as POST };

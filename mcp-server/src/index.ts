import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { fetchCatalog } from './catalog.js';
import { getArtifact } from './tools/get-artifact.js';
import { listArtifacts } from './tools/list-artifacts.js';
import { searchArtifacts } from './tools/search-artifacts.js';

function createServer(): McpServer {
	const server = new McpServer({ name: 'flare', version: '0.1.0' });

	server.registerTool(
		'list_artifacts',
		{
			description: 'List artifacts available in the Flare catalog.',
			inputSchema: {
				type: z
					.string()
					.optional()
					.describe('Filter by artifact type (e.g. "skill")'),
				workspace: z.string().optional().describe('Filter by workspace'),
				tags: z
					.string()
					.optional()
					.describe('Comma-separated tags to filter by'),
			},
		},
		(input) => listArtifacts(input, fetchCatalog),
	);

	server.registerTool(
		'get_artifact',
		{
			description: 'Get details for a specific artifact by name.',
			inputSchema: {
				name: z.string().describe('The artifact name'),
			},
		},
		(input) => getArtifact(input, fetchCatalog),
	);

	server.registerTool(
		'search_artifacts',
		{
			description:
				'Search artifacts by name or description (case-insensitive substring match).',
			inputSchema: {
				query: z
					.string()
					.describe('Search query matched against name and description'),
			},
		},
		(input) => searchArtifacts(input, fetchCatalog),
	);

	return server;
}

const PORT = Number(process.env.PORT) || 3742;
const app = createMcpExpressApp({ host: '127.0.0.1' });

app.post('/mcp', async (req: Request, res: Response) => {
	const server = createServer();
	const transport = new StreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
	});
	try {
		await server.connect(transport);
		await transport.handleRequest(req, res, req.body);
		res.on('close', () => {
			transport.close();
			server.close();
		});
	} catch (_err) {
		if (!res.headersSent) {
			res.status(500).json({
				jsonrpc: '2.0',
				error: { code: -32603, message: 'Internal server error' },
				id: null,
			});
		}
	}
});

app.listen(PORT, () => {
	console.log(`Flare MCP server listening on http://127.0.0.1:${PORT}/mcp`);
});

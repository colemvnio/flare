import { fetchCatalog } from '@flare/core';
import type { CatalogCapabilities } from '@flare/types';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { getArtifact } from './tools/get-artifact.js';
import { listArtifacts } from './tools/list-artifacts.js';
import { searchArtifacts } from './tools/search-artifacts.js';

const core: CatalogCapabilities = {
	async listArtifacts(opts) {
		const catalog = await fetchCatalog();
		let { artifacts } = catalog;
		if (opts.type) artifacts = artifacts.filter((ar) => ar.type === opts.type);
		if (opts.workspace)
			artifacts = artifacts.filter((ar) => ar.workspace === opts.workspace);
		if (opts.tags) {
			const filterTags = opts.tags.split(',').map((tg) => tg.trim());
			artifacts = artifacts.filter((ar) =>
				ar.tags?.some((tg) => filterTags.includes(tg)),
			);
		}
		return artifacts;
	},
	async searchArtifacts(query) {
		const catalog = await fetchCatalog();
		const lower = query.toLowerCase();
		return catalog.artifacts.filter(
			(ar) =>
				ar.name.toLowerCase().includes(lower) ||
				ar.description.toLowerCase().includes(lower),
		);
	},
	async getArtifact(name) {
		const catalog = await fetchCatalog();
		return catalog.artifacts.find((ar) => ar.name === name) ?? null;
	},
};

function createMcpServer(): McpServer {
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

export function startMcpServer(port: number): void {
	const app = createMcpExpressApp({ host: '127.0.0.1' });

	app.post('/mcp', async (req: Request, res: Response) => {
		const server = createMcpServer();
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

	app.listen(port, () => {
		console.log(`Flare MCP server listening on http://127.0.0.1:${port}/mcp`);
	});
}

export { core };

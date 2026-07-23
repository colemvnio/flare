import { intro, note } from '@clack/prompts';

export interface McpOpts {
	port?: number;
}

export async function mcp(opts: McpOpts = {}): Promise<void> {
	const port = opts.port ?? 3742;
	intro('Flare MCP server');
	note(
		`Run this to connect Claude Code:\n  claude mcp add flare --transport http http://127.0.0.1:${port}/mcp`,
		'Setup',
	);
	const { startMcpServer } = await import('@flare/mcp-server');
	startMcpServer(port);
}

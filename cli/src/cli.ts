import { cancel } from '@clack/prompts';
import { defineCommand, runMain } from 'citty';
import { init } from './commands/init.js';
import { list } from './commands/list.js';
import { pull } from './commands/pull.js';
import { remove } from './commands/remove.js';
import { setup } from './commands/setup.js';
import { sync } from './commands/sync.js';

process.on('SIGINT', () => {
	cancel('Cancelled.');
	process.exit(0);
});

process.on('uncaughtException', (err) => {
	cancel(err instanceof Error ? err.message : String(err));
	process.exit(1);
});

process.on('unhandledRejection', (err) => {
	cancel(err instanceof Error ? err.message : String(err));
	process.exit(1);
});

const main = defineCommand({
	meta: {
		name: 'flare',
		description: 'Distribute AI skills across your team.',
	},
	subCommands: {
		init: defineCommand({
			meta: { description: 'Scaffold a new skill.' },
			args: {
				name: {
					type: 'positional',
					required: false,
					description: 'Skill name',
				},
				description: {
					type: 'string',
					alias: 'd',
					description: 'When should an agent load this skill?',
				},
				chapters: {
					type: 'string',
					alias: 'c',
					description: 'Comma-separated chapter names',
				},
			},
			async run({ args }) {
				await init(args.name || undefined, {
					description: args.description || undefined,
					chapters: args.chapters !== undefined ? args.chapters : undefined,
				});
			},
		}),
		list: defineCommand({
			meta: { description: 'List available artifacts from the catalog.' },
			args: {
				type: {
					type: 'string',
					alias: 't',
					description: 'Filter by artifact type',
				},
				workspace: {
					type: 'string',
					alias: 'w',
					description: 'Filter by workspace',
				},
				installed: {
					type: 'boolean',
					alias: 'i',
					description: 'Show only installed artifacts',
				},
			},
			async run({ args }) {
				await list({
					type: args.type || undefined,
					workspace: args.workspace || undefined,
					installed: args.installed || false,
				});
			},
		}),
		pull: defineCommand({
			meta: { description: 'Install a skill from the catalog.' },
			args: {
				name: {
					type: 'positional',
					required: true,
					description: 'Name of the skill to install',
				},
				global: {
					type: 'boolean',
					alias: 'g',
					description: 'Install globally',
				},
				agent: { type: 'string', alias: 'a', description: 'Target agent name' },
				yes: {
					type: 'boolean',
					alias: 'y',
					description: 'Skip confirmation prompts',
				},
			},
			async run({ args }) {
				await pull(args.name, {
					global: args.global || false,
					agent: args.agent || undefined,
					yes: args.yes || false,
				});
			},
		}),
		remove: defineCommand({
			meta: { description: 'Uninstall an artifact.' },
			args: {
				name: {
					type: 'positional',
					required: true,
					description: 'Artifact name to remove',
				},
			},
			async run({ args }) {
				await remove(args.name);
			},
		}),
		setup: defineCommand({
			meta: { description: 'Authenticate and configure Flare.' },
			async run() {
				await setup();
			},
		}),
		sync: defineCommand({
			meta: { description: 'Re-pull all installed artifacts.' },
			async run() {
				await sync();
			},
		}),
		mcp: defineCommand({
			meta: { description: 'Start the local MCP server for Claude Code.' },
			args: {
				port: {
					type: 'string',
					alias: 'p',
					description: 'Port to listen on (default 3742)',
				},
			},
			async run({ args }) {
				const { mcp } = await import('./commands/mcp.js');
				await mcp({ port: args.port ? Number(args.port) : undefined });
			},
		}),
		config: defineCommand({
			meta: { description: 'Read or write Flare config.' },
			subCommands: {
				get: defineCommand({
					meta: { description: 'Get a config value.' },
					args: {
						key: {
							type: 'positional',
							required: true,
							description: 'Config key',
						},
					},
					async run({ args }) {
						const { configGet } = await import('./commands/config.js');
						configGet(args.key);
					},
				}),
				set: defineCommand({
					meta: { description: 'Set a config value.' },
					args: {
						key: {
							type: 'positional',
							required: true,
							description: 'Config key',
						},
						value: {
							type: 'positional',
							required: true,
							description: 'Value to set',
						},
					},
					async run({ args }) {
						const { configSet } = await import('./commands/config.js');
						configSet(args.key, args.value);
					},
				}),
				list: defineCommand({
					meta: { description: 'List all config values.' },
					async run() {
						const { configList } = await import('./commands/config.js');
						configList();
					},
				}),
			},
		}),
	},
});

runMain(main);

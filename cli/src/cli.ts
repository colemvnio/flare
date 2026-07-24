import { readFileSync } from 'node:fs';
import { cancel } from '@clack/prompts';
import { fetchCatalog, readCatalogCacheAny, readGlobalLock, readNewSkills, readProjectLock } from '@flare/core';
import { defineCommand, runMain } from 'citty';
import gradient from 'gradient-string';
import pc from 'picocolors';
import updateNotifier from 'update-notifier';
import { randomJoke } from './jokes.js';
import { init } from './commands/init.js';
import { list } from './commands/list.js';
import { pull } from './commands/pull.js';
import { remove } from './commands/remove.js';
import { setup } from './commands/setup.js';
import { sync } from './commands/sync.js';

const FLARE_GRADIENT = ['#ff9a00', '#ff6b35', '#f72585', '#7209b7'] as const;
const ISSUES_URL = 'https://github.com/colemvnio/flare/issues/new';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const notifier = updateNotifier({ pkg, updateCheckInterval: 1000 * 60 * 60 * 24 });

// Suppressed on SIGINT and fatal errors; shown on every other exit with code 0.
let showFooter = true;

function printFooter(): void {
	if (!process.stdout.isTTY) return;

	const time = new Date().toLocaleTimeString('en-US', {
		hour12: false,
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	});

	const brand = gradient(FLARE_GRADIENT)('flare');
	const joke = randomJoke();
	const footer = `  ${brand}${pc.dim(` · ${time} · ${joke}`)}`;

	let updateLine = '';
	try {
		const catalog = readCatalogCacheAny();
		const hints: string[] = [];

		if (notifier.update) {
			hints.push(
				pc.bold(pc.cyan(`⬆ Update available ${notifier.update.current} → ${notifier.update.latest}`)) +
				pc.dim(' — run npm i -g @tryflare/cli'),
			);
		}

		if (catalog) {
			const seenNames = new Set<string>();
			const installed = [
				...readProjectLock().artifacts,
				...readGlobalLock().artifacts,
			].filter((en) => {
				if (seenNames.has(en.name)) return false;
				seenNames.add(en.name);
				return true;
			});
			const stale = installed.filter((en) => {
				const ar = catalog.artifacts.find((ca) => ca.name === en.name);
				return ar !== undefined && ar.version !== en.version;
			}).length;
			if (stale > 0) {
				hints.push(
					pc.bold(pc.yellow(`↑ ${stale} update${stale === 1 ? '' : 's'} available`)) +
					pc.dim(' — run flare sync'),
				);
			}
		}

		const newSkills = readNewSkills();
		if (newSkills.length > 0) {
			hints.push(
				gradient(FLARE_GRADIENT)(`✦ New skill${newSkills.length === 1 ? '' : 's'}:`) +
				' ' + pc.bold(newSkills.join(', ')) +
				pc.dim(' — run flare pull'),
			);
		}

		if (hints.length > 0) {
			updateLine = `  ${hints.join(pc.dim('  ·  '))}\n`;
		}
	} catch {
		// never let a stale-check error surface
	}

	const width = process.stdout.columns || 80;
	const rule = gradient(FLARE_GRADIENT)('─'.repeat(width));
	process.stdout.write(`\n${rule}\n${updateLine}${footer}\n\n`);
}

process.on('exit', (code) => {
	// Always restore cursor and raw mode — @clack may leave them dirty if
	// process.exit() is called mid-prompt or mid-spinner.
	process.stdout.write('\x1b[?25h');
	if (process.stdin.isTTY) {
		try { process.stdin.setRawMode(false); } catch {}
	}
	if (showFooter && code === 0) printFooter();
});

process.on('SIGINT', () => {
	showFooter = false;
	cancel('Cancelled.');
	process.exit(0);
});

function handleFatalError(err: unknown): never {
	showFooter = false;
	cancel(err instanceof Error ? err.message : String(err));
	console.error(pc.dim(`\n  Bug? Open an issue: ${ISSUES_URL}`));
	process.exit(1);
}

process.on('uncaughtException', handleFatalError);
process.on('unhandledRejection', handleFatalError);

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
		copy: defineCommand({
			meta: { description: 'Copy catalog + installed skills to clipboard for LLM context.' },
			async run() {
				const { copy } = await import('./commands/copy.js');
				await copy();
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

(async () => {
	// Refresh cache in the background so the footer always has fresh update counts.
	fetchCatalog({ force: true }).catch(() => {});
	await runMain(main);
})();

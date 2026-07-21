import { emitKeypressEvents } from 'node:readline';
import { cancel } from '@clack/prompts';
import { defineCommand, runMain } from 'citty';
import { init } from './commands/init.js';
import { list } from './commands/list.js';
import { pull } from './commands/pull.js';
import { pushSkill } from './commands/push.js';
import { setup } from './commands/setup.js';

process.on('SIGINT', () => {
	cancel('Cancelled.');
	process.exit(0);
});

if (process.stdin.isTTY) {
	emitKeypressEvents(process.stdin);
	process.stdin.on('keypress', (_, key) => {
		if (key?.name === 'escape') {
			cancel('Cancelled.');
			process.exit(0);
		}
	});
}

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
			async run() {
				await list();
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
			},
			async run({ args }) {
				await pull(args.name);
			},
		}),
		push: defineCommand({
			meta: { description: 'Add a skill to the catalog.' },
			args: {
				path: {
					type: 'positional',
					required: true,
					description: 'Path to the skill directory',
				},
			},
			async run({ args }) {
				await pushSkill(args.path);
			},
		}),
		setup: defineCommand({
			meta: { description: 'Authenticate and configure Flare.' },
			async run() {
				await setup();
			},
		}),
	},
});

runMain(main);

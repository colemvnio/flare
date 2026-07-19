import { defineCommand, runMain } from 'citty';
import { list } from './commands/list.js';
import { pull } from './commands/pull.js';
import { setup } from './commands/setup.js';

const main = defineCommand({
	meta: {
		name: 'flare',
		description: 'Distribute AI skills across your team.',
	},
	subCommands: {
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
		setup: defineCommand({
			meta: { description: 'Authenticate and configure Flare.' },
			async run() {
				await setup();
			},
		}),
	},
});

runMain(main);

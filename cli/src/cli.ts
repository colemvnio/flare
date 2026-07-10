import { defineCommand, runMain } from 'citty';
import { list } from './commands/list.js';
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
		setup: defineCommand({
			meta: { description: 'Authenticate and configure Flare.' },
			async run() {
				await setup();
			},
		}),
	},
});

runMain(main);

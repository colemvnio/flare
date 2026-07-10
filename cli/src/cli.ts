import { defineCommand, runMain } from 'citty';
import { list } from './commands/list.js';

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
	},
});

runMain(main);

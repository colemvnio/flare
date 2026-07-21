import { homedir } from 'node:os';
import { join } from 'node:path';
import {
	cancel,
	intro,
	isCancel,
	multiselect,
	outro,
	select,
	spinner,
} from '@clack/prompts';
import type { AgentType } from '@flare/types';
import { AGENTS, detectAgents } from '../agents.js';
import { fetchCatalog } from '../catalog.js';
import { readConfig } from '../config.js';
import { installArtifact } from '../installer.js';
import { upsertLockEntry } from '../lock.js';
import { list } from './list.js';

export interface PullOpts {
	global?: boolean;
	agent?: string;
	yes?: boolean;
}

export async function pull(name: string, opts: PullOpts = {}): Promise<void> {
	intro(`Pulling ${name}…`);

	const fetchSpin = spinner();
	fetchSpin.start('Fetching catalog…');
	const catalog = await fetchCatalog();
	const artifact = catalog.artifacts.find((entry) => entry.name === name);

	if (!artifact) {
		fetchSpin.stop(`"${name}" not found. Here's what's available:`);
		await list();
		process.exit(1);
	}

	fetchSpin.stop(`Found ${name} v${artifact.version}.`);

	let selectedAgents: typeof AGENTS;

	if (opts.agent !== undefined) {
		const matched = AGENTS.find((ag) => ag.name === opts.agent);
		if (!matched) {
			cancel(`Unknown agent: ${opts.agent}`);
			process.exit(1);
		}
		selectedAgents = [matched];
	} else if (opts.yes) {
		selectedAgents = detectAgents();
		if (selectedAgents.length === 0) {
			const names = AGENTS.map((ag) => ag.displayName).join(', ');
			cancel(`No supported agents detected. Install one of: ${names}.`);
			process.exit(1);
		}
	} else {
		const detected = detectAgents();
		if (detected.length === 0) {
			const names = AGENTS.map((ag) => ag.displayName).join(', ');
			cancel(`No supported agents detected. Install one of: ${names}.`);
			process.exit(1);
		}

		const selectedSlugs = await multiselect({
			message: 'Install into which agents?',
			options: detected.map((ag) => ({
				value: ag.name,
				label: ag.displayName,
			})),
			required: true,
		});

		if (isCancel(selectedSlugs)) {
			cancel('Cancelled.');
			process.exit(0);
		}

		selectedAgents = AGENTS.filter((ag) =>
			(selectedSlugs as AgentType[]).includes(ag.name),
		);
	}

	let resolvedScope: 'project' | 'global';

	if (opts.global) {
		resolvedScope = 'global';
	} else if (opts.yes) {
		resolvedScope = readConfig().defaultScope;
	} else {
		const scope = await select({
			message: 'Install scope?',
			options: [
				{ value: 'project', label: 'Project', hint: 'this project only' },
				{
					value: 'global',
					label: 'Global',
					hint: 'all projects on this machine',
				},
			],
		});

		if (isCancel(scope)) {
			cancel('Cancelled.');
			process.exit(0);
		}

		resolvedScope = scope as 'project' | 'global';
	}

	const installSpin = spinner();
	const fallback = join(homedir(), '.skills');
	try {
		for (const ag of selectedAgents) {
			const baseDir =
				resolvedScope === 'project'
					? (ag.directories.skill ?? '.skills')
					: (ag.globalDirectories.skill ?? fallback);

			const targetDir = join(baseDir, name);
			installSpin.start(`Installing into ${ag.displayName}…`);
			await installArtifact(artifact, targetDir);
			installSpin.stop(`Installed into ${ag.displayName}.`);
		}
	} catch (err) {
		installSpin.stop('Installation failed.');
		cancel(err instanceof Error ? err.message : String(err));
		process.exit(1);
	}

	const config = readConfig();
	upsertLockEntry(resolvedScope, {
		name,
		version: artifact.version,
		source: `${config.remote}/${artifact.path}`,
		installedAt: new Date().toISOString(),
		scope: resolvedScope,
		agents: selectedAgents.map((ag) => ag.name),
		method: 'copy',
	});

	outro(`${name} installed successfully.`);
}

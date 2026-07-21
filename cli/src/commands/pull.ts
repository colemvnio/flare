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

export async function pull(name: string): Promise<void> {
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

	const detected = detectAgents();
	if (detected.length === 0) {
		const names = AGENTS.map((agent) => agent.displayName).join(', ');
		cancel(`No supported agents detected. Install one of: ${names}.`);
		process.exit(1);
	}

	const selectedSlugs = await multiselect({
		message: 'Install into which agents?',
		options: detected.map((agent) => ({
			value: agent.name,
			label: agent.displayName,
		})),
		required: true,
	});

	if (isCancel(selectedSlugs)) {
		cancel('Cancelled.');
		process.exit(0);
	}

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

	const selectedAgents = AGENTS.filter((agent) =>
		(selectedSlugs as AgentType[]).includes(agent.name),
	);
	const resolvedScope = scope as 'project' | 'global';

	const installSpin = spinner();
	const fallback = join(homedir(), '.skills');
	try {
		for (const agent of selectedAgents) {
			const baseDir =
				resolvedScope === 'project'
					? (agent.directories.skill ?? '.skills')
					: (agent.globalDirectories.skill ?? fallback);

			const targetDir = join(baseDir, name);
			installSpin.start(`Installing into ${agent.displayName}…`);
			await installArtifact(artifact, targetDir);
			installSpin.stop(`Installed into ${agent.displayName}.`);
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
		agents: selectedAgents.map((agent) => agent.name),
		method: 'copy',
	});

	outro(`${name} installed successfully.`);
}

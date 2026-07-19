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

	const s = spinner();
	s.start('Fetching catalog…');
	const catalog = await fetchCatalog();
	const artifact = catalog.artifacts.find((a) => a.name === name);

	if (!artifact) {
		s.stop(`"${name}" not found. Here's what's available:`);
		await list();
		process.exit(1);
	}

	s.stop(`Found ${name} v${artifact.version}.`);

	const detected = detectAgents();
	if (detected.length === 0) {
		const names = AGENTS.map((a) => a.displayName).join(', ');
		cancel(`No supported agents detected. Install one of: ${names}.`);
		process.exit(1);
	}

	const selectedSlugs = await multiselect({
		message: 'Install into which agents?',
		options: detected.map((a) => ({ value: a.name, label: a.displayName })),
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

	const selectedAgents = AGENTS.filter((a) =>
		(selectedSlugs as AgentType[]).includes(a.name),
	);
	const resolvedScope = scope as 'project' | 'global';

	const s2 = spinner();
	const fallback = join(homedir(), '.skills');
	try {
		for (const agent of selectedAgents) {
			const baseDir =
				resolvedScope === 'project'
					? (agent.directories.skill ?? '.skills')
					: (agent.globalDirectories.skill ?? fallback);

			const targetDir = join(baseDir, name);
			s2.start(`Installing into ${agent.displayName}…`);
			await installArtifact(artifact, targetDir);
			s2.stop(`Installed into ${agent.displayName}.`);
		}
	} catch (err) {
		s2.stop('Installation failed.');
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
		agents: selectedAgents.map((a) => a.name),
		method: 'copy',
	});

	outro(`${name} installed successfully.`);
}

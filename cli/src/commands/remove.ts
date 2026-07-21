import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { cancel, outro } from '@clack/prompts';
import { AGENTS } from '../agents.js';
import { readGlobalLock, readProjectLock, removeLockEntry } from '../lock.js';

export async function remove(name: string): Promise<void> {
	const projectLock = readProjectLock();
	const globalLock = readGlobalLock();

	const projectEntry = projectLock.artifacts.find((ar) => ar.name === name);
	const globalEntry = globalLock.artifacts.find((ar) => ar.name === name);

	if (!projectEntry && !globalEntry) {
		cancel(`"${name}" is not installed.`);
		process.exit(1);
	}

	for (const entry of [projectEntry, globalEntry]) {
		if (!entry) continue;
		for (const agentSlug of entry.agents) {
			const ag = AGENTS.find((ag) => ag.name === agentSlug);
			if (!ag) continue;
			const targetDir =
				entry.scope === 'project'
					? ag.directories.skill
					: ag.globalDirectories.skill;
			if (!targetDir) continue;
			rmSync(join(targetDir, name), { recursive: true, force: true });
		}
		removeLockEntry(entry.scope, name);
	}

	outro(`${name} removed.`);
}

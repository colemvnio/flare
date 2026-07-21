import { join } from 'node:path';
import {
	cancel,
	confirm,
	intro,
	isCancel,
	note,
	outro,
	spinner,
} from '@clack/prompts';
import { AGENTS } from '../agents.js';
import { fetchCatalog } from '../catalog.js';
import { installArtifact } from '../installer.js';
import { readGlobalLock, readProjectLock, upsertLockEntry } from '../lock.js';

export async function sync(): Promise<void> {
	intro('Syncing installed artifacts…');

	const projectLock = readProjectLock();
	const globalLock = readGlobalLock();

	const seen = new Set<string>();
	const entries = [...projectLock.artifacts, ...globalLock.artifacts].filter(
		(entry) => {
			const key = `${entry.name}:${entry.scope}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		},
	);

	if (entries.length === 0) {
		cancel('Nothing installed. Run `flare pull <name>` first.');
		process.exit(0);
	}

	const catalog = await fetchCatalog({ force: true });

	note(entries.map((en) => en.name).join('\n'), 'Will sync');
	const confirmed = await confirm({ message: 'Sync these artifacts?' });
	if (isCancel(confirmed) || !confirmed) {
		cancel('Sync cancelled.');
		process.exit(0);
	}

	let synced = 0;

	for (const entry of entries) {
		const artifact = catalog.artifacts.find((ar) => ar.name === entry.name);
		if (!artifact) {
			note(`"${entry.name}" is no longer in the catalog — skipped.`);
			continue;
		}

		const spin = spinner();
		let agentInstalled = false;
		try {
			for (const slug of entry.agents) {
				const ag = AGENTS.find((cfg) => cfg.name === slug);
				if (!ag) continue;
				const resolvedDir =
					entry.scope === 'project'
						? ag.directories.skill
						: ag.globalDirectories.skill;
				if (!resolvedDir) continue;
				const fullPath = join(resolvedDir, entry.name);
				spin.start(`Syncing ${entry.name} into ${ag.displayName}…`);
				await installArtifact(artifact, fullPath);
				spin.stop(`${entry.name} → ${ag.displayName}`);
				agentInstalled = true;
			}
		} catch (err) {
			spin.stop('');
			cancel(err instanceof Error ? err.message : String(err));
			process.exit(1);
		}

		upsertLockEntry(entry.scope, {
			...entry,
			installedAt: new Date().toISOString(),
		});
		if (agentInstalled) synced++;
	}

	outro(synced === 0 ? 'Nothing to sync.' : `${synced} artifact(s) synced.`);
}

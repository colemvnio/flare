import { execSync } from 'node:child_process';
import { fetchCatalog, readConfig, readGlobalLock, readProjectLock } from '@flare/core';

function toClipboard(text: string): void {
	const platform = process.platform;
	if (platform === 'darwin') {
		execSync('pbcopy', { input: text });
	} else if (platform === 'linux') {
		try {
			execSync('xclip -selection clipboard', { input: text });
		} catch {
			execSync('xsel --clipboard --input', { input: text });
		}
	} else if (platform === 'win32') {
		execSync('clip', { input: text });
	} else {
		throw new Error(`Clipboard not supported on platform: ${platform}`);
	}
}

export async function copy(): Promise<void> {
	const catalog = await fetchCatalog();
	const config = readConfig();

	const projectLock = readProjectLock();
	const globalLock = readGlobalLock();
	const installedNames = new Set<string>([
		...projectLock.artifacts.map((en) => en.name),
		...globalLock.artifacts.map((en) => en.name),
	]);

	const remote = config.remote.replace('https://github.com/', 'github.com/');
	const lines: string[] = [`# Flare Skills — ${remote}`, ''];

	const available = catalog.artifacts.filter((ar) => !ar.internal);
	if (available.length === 0) {
		lines.push('No skills available in catalog.');
	} else {
		lines.push('## Available skills', '');
		for (const ar of available) {
			const installed = installedNames.has(ar.name) ? ' ✓' : '';
			lines.push(`- **${ar.name}** (v${ar.version})${installed}: ${ar.description}`);
		}
	}

	if (installedNames.size > 0) {
		lines.push('', '## Installed locally', '');
		for (const entry of [...projectLock.artifacts, ...globalLock.artifacts]) {
			const scope = entry.scope === 'global' ? 'global' : 'project';
			const agents = entry.agents.join(', ');
			lines.push(`- **${entry.name}** v${entry.version} (${scope}) — ${agents}`);
		}
	}

	const text = lines.join('\n');
	toClipboard(text);
	console.log(`Copied ${available.length} skill(s) to clipboard.`);
}

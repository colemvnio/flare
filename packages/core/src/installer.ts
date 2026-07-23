import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Artifact } from '@flare/types';
import { readConfig } from './config.js';

interface GitHubFile {
	name: string;
	type: 'file' | 'dir';
	// biome-ignore lint/style/useNamingConvention: GitHub API field name
	download_url: string | null;
}

function parseOwnerRepo(remote: string): [string, string] {
	const { pathname } = new URL(remote);
	const [owner, rawRepo] = pathname.split('/').filter(Boolean);
	const repo = rawRepo.replace(/\.git$/, '');
	return [owner, repo];
}

async function listContents(
	owner: string,
	repo: string,
	path: string,
	token: string,
): Promise<GitHubFile[]> {
	const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
	const res = await fetch(url, {
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'application/vnd.github+json',
		},
	});
	if (!res.ok) {
		throw new Error(
			`Failed to fetch contents at ${path}: ${res.status} ${res.statusText}`,
		);
	}
	return (await res.json()) as GitHubFile[];
}

async function downloadFile(url: string, token: string): Promise<string> {
	const res = await fetch(url, {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (!res.ok) {
		throw new Error(`Failed to download file: ${res.status} ${res.statusText}`);
	}
	return res.text();
}

export async function installArtifact(
	artifact: Artifact,
	targetDir: string,
): Promise<void> {
	const config = readConfig();
	if (!config.githubToken) {
		throw new Error('No GitHub token configured. Run `flare setup` first.');
	}

	const [owner, repo] = parseOwnerRepo(config.remote);
	const files = await listContents(
		owner,
		repo,
		artifact.path,
		config.githubToken,
	);

	mkdirSync(targetDir, { recursive: true });

	for (const file of files) {
		if (file.type === 'dir') {
			throw new Error(
				`Skill "${artifact.name}" contains a subdirectory ("${file.name}") — skills must be flat directories.`,
			);
		}
		if (file.download_url) {
			const content = await downloadFile(file.download_url, config.githubToken);
			writeFileSync(join(targetDir, file.name), content, 'utf-8');
		}
	}
}

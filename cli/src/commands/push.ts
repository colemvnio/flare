import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import matter from 'gray-matter';
import type { Artifact, FlareJson } from '@flare/types';
import { validateFrontmatter } from '../validator.js';

function findRepoRoot(): string {
	try {
		return execSync('git rev-parse --show-toplevel', {
			encoding: 'utf-8',
		}).trim();
	} catch {
		throw new Error('Not inside a git repository.');
	}
}

function upsertArtifact(repoRoot: string, artifact: Artifact): void {
	const flareJsonPath = join(repoRoot, 'flare.json');
	const raw: FlareJson = existsSync(flareJsonPath)
		? (JSON.parse(readFileSync(flareJsonPath, 'utf-8')) as FlareJson)
		: { version: '1.0.0', generated: '', artifacts: [] };

	const idx = raw.artifacts.findIndex(
		(existing) => existing.name === artifact.name,
	);
	if (idx >= 0) {
		raw.artifacts[idx] = artifact;
	} else {
		raw.artifacts.push(artifact);
	}
	raw.generated = new Date().toISOString();

	writeFileSync(flareJsonPath, JSON.stringify(raw, null, '\t'), 'utf-8');
}

export async function pushSkill(skillPath: string): Promise<void> {
	const absPath = resolve(skillPath);
	const skillMdPath = join(absPath, 'SKILL.md');

	if (!existsSync(skillMdPath)) {
		throw new Error(`No SKILL.md found at ${skillMdPath}`);
	}

	const { data } = matter(readFileSync(skillMdPath, 'utf-8'));
	if (!data.type) data.type = 'skill';
	if (!data.version) data.version = '0.1.0';

	const result = validateFrontmatter(data, `skills/${data.name}`);
	if (!result.valid) {
		const msgs = result.errors
			.map((validationError) => `  ${validationError.field}: ${validationError.message}`)
			.join('\n');
		throw new Error(`SKILL.md validation failed:\n${msgs}`);
	}

	const artifact = result.artifact as Artifact;
	const repoRoot = findRepoRoot();
	const dest = join(repoRoot, 'skills', artifact.name);

	cpSync(absPath, dest, { recursive: true });
	upsertArtifact(repoRoot, { ...artifact, path: `skills/${artifact.name}` });

	if (absPath !== resolve(dest)) {
		rmSync(absPath, { recursive: true, force: true });
	}
}

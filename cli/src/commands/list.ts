import pc from 'picocolors';
import { fetchCatalog } from '../catalog.js';
import { readGlobalLock, readProjectLock } from '../lock.js';

export interface ListOpts {
	type?: string;
	workspace?: string;
	installed?: boolean;
}

export async function list(opts: ListOpts = {}): Promise<void> {
	const catalog = await fetchCatalog();
	let artifacts = catalog.artifacts;

	if (opts.type !== undefined) {
		artifacts = artifacts.filter((ar) => ar.type === opts.type);
	}

	if (opts.workspace !== undefined) {
		artifacts = artifacts.filter((ar) => ar.workspace === opts.workspace);
	}

	if (opts.installed === true) {
		const projectLock = readProjectLock();
		const globalLock = readGlobalLock();
		const installedNames = new Set<string>([
			...projectLock.artifacts.map((en) => en.name),
			...globalLock.artifacts.map((en) => en.name),
		]);
		artifacts = artifacts.filter((ar) => installedNames.has(ar.name));
	}

	if (artifacts.length === 0) {
		console.log(pc.yellow('No artifacts in catalog.'));
		return;
	}

	const nameWidth = Math.max(...artifacts.map((ar) => ar.name.length));

	console.log('');
	for (const artifact of artifacts) {
		const name = pc.bold(artifact.name.padEnd(nameWidth));
		const version = pc.dim(artifact.version.padEnd(8));
		console.log(`  ${name}  ${version}  ${artifact.description}`);
	}
	console.log('');
	console.log(pc.dim(`${artifacts.length} artifact(s)`));
}

import pc from 'picocolors';
import { fetchCatalog } from '../catalog.js';

export async function list(): Promise<void> {
	const catalog = await fetchCatalog();

	if (catalog.artifacts.length === 0) {
		console.log(pc.yellow('No artifacts in catalog.'));
		return;
	}

	const nameWidth = Math.max(...catalog.artifacts.map((art) => art.name.length));

	console.log('');
	for (const artifact of catalog.artifacts) {
		const name = pc.bold(artifact.name.padEnd(nameWidth));
		const version = pc.dim(artifact.version.padEnd(8));
		console.log(`  ${name}  ${version}  ${artifact.description}`);
	}
	console.log('');
	console.log(pc.dim(`${catalog.artifacts.length} artifact(s)`));
}

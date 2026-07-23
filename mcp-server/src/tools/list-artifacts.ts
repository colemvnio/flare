import type { FlareJson } from '@flare/types';

export interface ListArtifactsInput {
	type?: string;
	workspace?: string;
	tags?: string;
}

export async function listArtifacts(
	input: ListArtifactsInput,
	fetchCatalog: () => Promise<FlareJson>,
) {
	const catalog = await fetchCatalog();
	let { artifacts } = catalog;

	if (input.type) {
		artifacts = artifacts.filter((ar) => ar.type === input.type);
	}
	if (input.workspace) {
		artifacts = artifacts.filter((ar) => ar.workspace === input.workspace);
	}
	if (input.tags) {
		const filterTags = input.tags.split(',').map((tg) => tg.trim());
		artifacts = artifacts.filter((ar) =>
			ar.tags?.some((tg) => filterTags.includes(tg)),
		);
	}

	return {
		content: [
			{ type: 'text' as const, text: JSON.stringify(artifacts, null, 2) },
		],
	};
}

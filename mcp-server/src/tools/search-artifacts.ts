import type { FlareJson } from '@flare/types';

export interface SearchArtifactsInput {
	query: string;
}

export async function searchArtifacts(
	input: SearchArtifactsInput,
	fetchCatalog: () => Promise<FlareJson>,
) {
	const catalog = await fetchCatalog();
	const lower = input.query.toLowerCase();
	const results = catalog.artifacts.filter(
		(ar) =>
			ar.name.toLowerCase().includes(lower) ||
			ar.description.toLowerCase().includes(lower),
	);

	return {
		content: [
			{ type: 'text' as const, text: JSON.stringify(results, null, 2) },
		],
	};
}

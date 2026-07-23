import type { FlareJson } from '@flare/types';

export interface GetArtifactInput {
	name: string;
}

export async function getArtifact(
	input: GetArtifactInput,
	fetchCatalog: () => Promise<FlareJson>,
) {
	const catalog = await fetchCatalog();
	const artifact = catalog.artifacts.find((ar) => ar.name === input.name);

	if (!artifact) {
		return {
			content: [
				{
					type: 'text' as const,
					text: `No artifact named "${input.name}" found in the catalog.`,
				},
			],
			isError: true,
		};
	}

	return {
		content: [
			{ type: 'text' as const, text: JSON.stringify(artifact, null, 2) },
		],
	};
}

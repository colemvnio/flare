import type { Artifact, FlareJson } from '@flare/types';
import { getArtifact } from '../src/tools/get-artifact.js';
import { listArtifacts } from '../src/tools/list-artifacts.js';
import { searchArtifacts } from '../src/tools/search-artifacts.js';

const SKILL_A: Artifact = {
	name: 'create-skill',
	type: 'skill',
	version: '1.0.0',
	description: 'Load when creating a new Flare skill.',
	path: 'skills/create-skill',
	workspace: 'platform',
	tags: ['authoring', 'catalog'],
};

const SKILL_B: Artifact = {
	name: 'flare-cli',
	type: 'skill',
	version: '1.0.0',
	description: 'Load when using the Flare CLI.',
	path: 'skills/flare-cli',
	workspace: 'tooling',
	tags: ['cli'],
};

function makeCatalog(artifacts: Artifact[]): FlareJson {
	return { version: '1.0.0', generated: '2026-07-21T00:00:00Z', artifacts };
}

function makeFetch(catalog: FlareJson) {
	return async () => catalog;
}

describe('listArtifacts', () => {
	describe('Given a catalog with two skills', () => {
		const fetch = makeFetch(makeCatalog([SKILL_A, SKILL_B]));

		describe('When called with no filters', () => {
			it('Then returns both artifacts', async () => {
				const result = await listArtifacts({}, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(2);
			});
		});

		describe('When filtered by type "skill"', () => {
			it('Then returns both (both are skills)', async () => {
				const result = await listArtifacts({ type: 'skill' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(2);
			});
		});

		describe('When filtered by workspace "platform"', () => {
			it('Then returns only SKILL_A', async () => {
				const result = await listArtifacts({ workspace: 'platform' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(1);
				expect(parsed[0].name).toBe('create-skill');
			});
		});

		describe('When filtered by tags "cli"', () => {
			it('Then returns only SKILL_B', async () => {
				const result = await listArtifacts({ tags: 'cli' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(1);
				expect(parsed[0].name).toBe('flare-cli');
			});
		});
	});

	describe('Given an empty catalog', () => {
		const fetch = makeFetch(makeCatalog([]));

		describe('When called with no filters', () => {
			it('Then returns an empty array', async () => {
				const result = await listArtifacts({}, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(0);
			});
		});
	});
});

describe('getArtifact', () => {
	describe('Given a catalog with two skills', () => {
		const fetch = makeFetch(makeCatalog([SKILL_A, SKILL_B]));

		describe('When called with an existing name', () => {
			it('Then returns the artifact', async () => {
				const result = await getArtifact({ name: 'create-skill' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed.name).toBe('create-skill');
				expect(result.isError).toBeUndefined();
			});
		});

		describe('When called with a missing name', () => {
			it('Then returns isError true', async () => {
				const result = await getArtifact({ name: 'does-not-exist' }, fetch);
				expect(result.isError).toBe(true);
				expect(result.content[0].text).toContain('"does-not-exist"');
			});
		});
	});
});

describe('searchArtifacts', () => {
	describe('Given a catalog with two skills', () => {
		const fetch = makeFetch(makeCatalog([SKILL_A, SKILL_B]));

		describe('When searching for "flare"', () => {
			it('Then returns both (both have "flare" in description or name)', async () => {
				const result = await searchArtifacts({ query: 'flare' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(2);
			});
		});

		describe('When searching for "creating"', () => {
			it('Then returns only SKILL_A (description match)', async () => {
				const result = await searchArtifacts({ query: 'creating' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(1);
				expect(parsed[0].name).toBe('create-skill');
			});
		});

		describe('When searching for a query with no matches', () => {
			it('Then returns an empty array', async () => {
				const result = await searchArtifacts({ query: 'zzznomatch' }, fetch);
				const parsed = JSON.parse(result.content[0].text);
				expect(parsed).toHaveLength(0);
			});
		});
	});
});

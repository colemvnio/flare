import type { Artifact } from '@flare/types';
import { fetchCatalog } from '../src/catalog.js';
import { list } from '../src/commands/list.js';
import { readGlobalLock, readProjectLock } from '../src/lock.js';

vi.mock('../src/catalog.js', () => ({ fetchCatalog: vi.fn() }));
vi.mock('../src/lock.js', () => ({
	readProjectLock: vi.fn(),
	readGlobalLock: vi.fn(),
}));
vi.mock('@clack/prompts', () => ({
	cancel: vi.fn(),
	outro: vi.fn(),
}));

const mockFetchCatalog = vi.mocked(fetchCatalog);
const mockReadProjectLock = vi.mocked(readProjectLock);
const mockReadGlobalLock = vi.mocked(readGlobalLock);

const SKILL_A: Artifact = {
	name: 'skill-a',
	type: 'skill',
	version: '1.0.0',
	description: 'Skill A',
	path: 'skills/skill-a',
	workspace: 'platform',
};

const SKILL_B: Artifact = {
	name: 'skill-b',
	type: 'skill',
	version: '2.0.0',
	description: 'Skill B',
	path: 'skills/skill-b',
	workspace: 'backend',
};

function makeFlareJson(artifacts: Artifact[]) {
	return {
		version: '1.0.0' as const,
		generated: '2026-07-21T00:00:00Z',
		artifacts,
	};
}

function emptyLock() {
	return { artifacts: [] };
}

describe('list', () => {
	let logSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
		mockReadProjectLock.mockReturnValue(emptyLock());
		mockReadGlobalLock.mockReturnValue(emptyLock());
	});

	afterEach(() => {
		logSpy.mockRestore();
	});

	describe('Given a catalog with two artifacts', () => {
		beforeEach(() => {
			mockFetchCatalog.mockResolvedValue(makeFlareJson([SKILL_A, SKILL_B]));
		});

		describe('When list() is called with no opts', () => {
			it('Then displays all artifacts', async () => {
				await list();
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('skill-a');
				expect(output).toContain('skill-b');
			});

			it('Then shows the artifact count', async () => {
				await list();
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('2 artifact(s)');
			});
		});

		describe('When list() is called with type: "skill"', () => {
			it('Then displays both skill artifacts', async () => {
				await list({ type: 'skill' });
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('skill-a');
				expect(output).toContain('skill-b');
			});
		});

		describe('When list() is called with workspace: "platform"', () => {
			it('Then displays only skill-a', async () => {
				await list({ workspace: 'platform' });
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('skill-a');
				expect(output).not.toContain('skill-b');
			});

			it('Then shows a count of 1', async () => {
				await list({ workspace: 'platform' });
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('1 artifact(s)');
			});
		});

		describe('When list() is called with installed: true and skill-a is in the project lock', () => {
			beforeEach(() => {
				mockReadProjectLock.mockReturnValue({
					artifacts: [
						{
							name: 'skill-a',
							version: '1.0.0',
							source: 'github:org/repo',
							installedAt: '2026-07-21T00:00:00Z',
							scope: 'project',
							agents: ['claude-code'],
							method: 'copy',
						},
					],
				});
			});

			it('Then displays only skill-a', async () => {
				await list({ installed: true });
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('skill-a');
				expect(output).not.toContain('skill-b');
			});
		});

		describe('When list() is called with installed: true and both locks are empty', () => {
			it('Then displays the no-artifacts message', async () => {
				await list({ installed: true });
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('No artifacts in catalog.');
			});
		});
	});

	describe('Given an empty catalog', () => {
		beforeEach(() => {
			mockFetchCatalog.mockResolvedValue(makeFlareJson([]));
		});

		describe('When list() is called with no opts', () => {
			it('Then displays the no-artifacts message', async () => {
				await list();
				const output = logSpy.mock.calls.flat().join('\n');
				expect(output).toContain('No artifacts in catalog.');
			});
		});
	});
});

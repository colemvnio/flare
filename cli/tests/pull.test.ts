import { cancel, multiselect, select } from '@clack/prompts';
import type { Artifact } from '@flare/types';
import { detectAgents } from '../src/agents.js';
import { fetchCatalog } from '../src/catalog.js';
import { pull } from '../src/commands/pull.js';
import { readConfig } from '../src/config.js';
import { installArtifact } from '../src/installer.js';
import { upsertLockEntry } from '../src/lock.js';

vi.mock('../src/catalog.js', () => ({ fetchCatalog: vi.fn() }));
vi.mock('../src/installer.js', () => ({ installArtifact: vi.fn() }));
vi.mock('../src/lock.js', () => ({ upsertLockEntry: vi.fn() }));
vi.mock('../src/agents.js', () => ({
	AGENTS: [
		{
			name: 'claude-code',
			displayName: 'Claude Code',
			directories: { skill: '.claude/skills' },
			globalDirectories: { skill: '/mock/home/.claude/skills' },
		},
		{
			name: 'codex',
			displayName: 'Codex',
			directories: { skill: '.codex/skills' },
			globalDirectories: { skill: '/mock/home/.codex/skills' },
		},
	],
	detectAgents: vi.fn(),
}));
vi.mock('../src/config.js', () => ({ readConfig: vi.fn() }));
vi.mock('@clack/prompts', () => ({
	intro: vi.fn(),
	outro: vi.fn(),
	cancel: vi.fn(),
	spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn(), message: vi.fn() })),
	multiselect: vi.fn(),
	select: vi.fn(),
	isCancel: vi.fn(() => false),
}));
vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));

const mockFetchCatalog = vi.mocked(fetchCatalog);
const mockInstallArtifact = vi.mocked(installArtifact);
const _mockUpsertLockEntry = vi.mocked(upsertLockEntry);
const mockDetectAgents = vi.mocked(detectAgents);
const mockReadConfig = vi.mocked(readConfig);
const mockCancel = vi.mocked(cancel);
const mockMultiselect = vi.mocked(multiselect);
const mockSelect = vi.mocked(select);

const MOCK_ARTIFACT: Artifact = {
	name: 'skill-a',
	type: 'skill',
	version: '1.0.0',
	description: 'Test skill',
	path: 'skills/skill-a',
};

function makeCatalog(artifacts: Artifact[]) {
	return {
		version: '1.0.0' as const,
		generated: '2026-07-21T00:00:00Z',
		artifacts,
	};
}

describe('pull', () => {
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
			throw new Error('exit');
		}) as () => never);
		mockFetchCatalog.mockResolvedValue(makeCatalog([MOCK_ARTIFACT]));
		mockInstallArtifact.mockResolvedValue(undefined);
		mockReadConfig.mockReturnValue({
			remote: 'https://raw.githubusercontent.com/example/flare/main',
			defaultScope: 'project',
		} as ReturnType<typeof readConfig>);
	});

	afterEach(() => {
		exitSpy.mockRestore();
	});

	describe('Given opts.global = true', () => {
		beforeEach(() => {
			mockDetectAgents.mockReturnValue([
				{
					name: 'claude-code',
					displayName: 'Claude Code',
					directories: { skill: '.claude/skills' },
					globalDirectories: { skill: '/mock/home/.claude/skills' },
				},
			]);
			mockMultiselect.mockResolvedValue(['claude-code']);
		});

		describe('When pull runs', () => {
			it('Then installArtifact is called with the globalDirectories path', async () => {
				await pull('skill-a', { global: true, yes: true });
				expect(mockInstallArtifact).toHaveBeenCalledWith(
					MOCK_ARTIFACT,
					'/mock/home/.claude/skills/skill-a',
				);
			});

			it('Then the scope select prompt is not called', async () => {
				await pull('skill-a', { global: true, yes: true });
				expect(mockSelect).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given opts.agent = "claude-code"', () => {
		beforeEach(() => {
			mockDetectAgents.mockReturnValue([]);
		});

		describe('When pull runs', () => {
			it('Then multiselect is not called', async () => {
				await pull('skill-a', { agent: 'claude-code', global: true });
				expect(mockMultiselect).not.toHaveBeenCalled();
			});

			it('Then installArtifact is called for claude-code only', async () => {
				await pull('skill-a', { agent: 'claude-code', global: true });
				expect(mockInstallArtifact).toHaveBeenCalledTimes(1);
				expect(mockInstallArtifact).toHaveBeenCalledWith(
					MOCK_ARTIFACT,
					'/mock/home/.claude/skills/skill-a',
				);
			});
		});
	});

	describe('Given opts.agent = "unknown-agent"', () => {
		describe('When pull runs', () => {
			it('Then cancel is called with "Unknown agent"', async () => {
				await expect(
					pull('skill-a', { agent: 'unknown-agent' }),
				).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith('Unknown agent: unknown-agent');
			});

			it('Then process.exit(1) is called', async () => {
				await expect(
					pull('skill-a', { agent: 'unknown-agent' }),
				).rejects.toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});
		});
	});

	describe('Given opts.yes = true with 2 detected agents', () => {
		beforeEach(() => {
			mockDetectAgents.mockReturnValue([
				{
					name: 'claude-code',
					displayName: 'Claude Code',
					directories: { skill: '.claude/skills' },
					globalDirectories: { skill: '/mock/home/.claude/skills' },
				},
				{
					name: 'codex',
					displayName: 'Codex',
					directories: { skill: '.codex/skills' },
					globalDirectories: { skill: '/mock/home/.codex/skills' },
				},
			]);
		});

		describe('When pull runs', () => {
			it('Then multiselect is not called', async () => {
				await pull('skill-a', { yes: true });
				expect(mockMultiselect).not.toHaveBeenCalled();
			});

			it('Then installArtifact is called twice', async () => {
				await pull('skill-a', { yes: true });
				expect(mockInstallArtifact).toHaveBeenCalledTimes(2);
			});
		});
	});

	describe('Given opts.yes = true with zero detected agents', () => {
		beforeEach(() => {
			mockDetectAgents.mockReturnValue([]);
		});

		describe('When pull runs', () => {
			it('Then cancel is called and exits 1', async () => {
				await expect(pull('skill-a', { yes: true })).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith(
					expect.stringContaining('No supported agents detected'),
				);
				expect(exitSpy).toHaveBeenCalledWith(1);
			});

			it('Then installArtifact is not called', async () => {
				await expect(pull('skill-a', { yes: true })).rejects.toThrow('exit');
				expect(mockInstallArtifact).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given --agent --global --yes combined', () => {
		describe('When pull runs', () => {
			it('Then installs non-interactively to the global path', async () => {
				await pull('skill-a', {
					agent: 'claude-code',
					global: true,
					yes: true,
				});
				expect(mockMultiselect).not.toHaveBeenCalled();
				expect(mockSelect).not.toHaveBeenCalled();
				expect(mockInstallArtifact).toHaveBeenCalledWith(
					MOCK_ARTIFACT,
					'/mock/home/.claude/skills/skill-a',
				);
			});
		});
	});

	describe('Given artifact not in catalog', () => {
		beforeEach(() => {
			mockFetchCatalog.mockResolvedValue(makeCatalog([]));
		});

		describe('When pull runs', () => {
			it('Then cancel is called and exits 1', async () => {
				await expect(pull('skill-a', { yes: true })).rejects.toThrow('exit');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});
		});
	});
});

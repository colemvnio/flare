import { rmSync } from 'node:fs';
import { cancel, outro } from '@clack/prompts';
import type { AgentType } from '@flare/types';
import { remove } from '../src/commands/remove.js';
import {
	readGlobalLock,
	readProjectLock,
	removeLockEntry,
} from '../src/lock.js';

vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));
vi.mock('node:fs', () => ({
	rmSync: vi.fn(),
}));
vi.mock('../src/lock.js', () => ({
	readProjectLock: vi.fn(),
	readGlobalLock: vi.fn(),
	removeLockEntry: vi.fn(),
}));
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
			directories: { skill: '.agents/skills' },
			globalDirectories: { skill: '/mock/home/.agents/skills' },
		},
	],
}));
vi.mock('@clack/prompts', () => ({
	cancel: vi.fn(),
	outro: vi.fn(),
}));

const mockRmSync = vi.mocked(rmSync);
const mockCancel = vi.mocked(cancel);
const mockOutro = vi.mocked(outro);
const mockReadProjectLock = vi.mocked(readProjectLock);
const mockReadGlobalLock = vi.mocked(readGlobalLock);
const mockRemoveLockEntry = vi.mocked(removeLockEntry);

describe('remove', () => {
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
			throw new Error('exit');
		}) as () => never);
	});

	afterEach(() => {
		exitSpy.mockRestore();
	});

	describe('Given name not in any lock', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [] });
			mockReadGlobalLock.mockReturnValue({ artifacts: [] });
		});

		describe('When remove runs', () => {
			it('Then cancel called with not installed message and exits 1', async () => {
				await expect(remove('skill-a')).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith('"skill-a" is not installed.');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});
		});
	});

	describe('Given project-scoped entry with 2 agents (claude-code, codex)', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({
				artifacts: [
					{
						name: 'skill-a',
						scope: 'project' as const,
						agents: ['claude-code', 'codex'] as AgentType[],
						version: '1.0.0' as const,
						source: 'https://example.com',
						installedAt: '2026-01-01T00:00:00Z',
						method: 'copy' as const,
					},
				],
			});
			mockReadGlobalLock.mockReturnValue({ artifacts: [] });
		});

		describe('When remove runs', () => {
			it('Then rmSync is called twice (once per agent dir)', async () => {
				await remove('skill-a');
				expect(mockRmSync).toHaveBeenCalledTimes(2);
				expect(mockRmSync).toHaveBeenCalledWith('.claude/skills/skill-a', {
					recursive: true,
					force: true,
				});
				expect(mockRmSync).toHaveBeenCalledWith('.agents/skills/skill-a', {
					recursive: true,
					force: true,
				});
			});

			it('Then removeLockEntry called with project scope', async () => {
				await remove('skill-a');
				expect(mockRemoveLockEntry).toHaveBeenCalledWith('project', 'skill-a');
			});

			it('Then outro is called', async () => {
				await remove('skill-a');
				expect(mockOutro).toHaveBeenCalledWith('skill-a removed.');
			});
		});
	});

	describe('Given global-scoped entry with 1 agent', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [] });
			mockReadGlobalLock.mockReturnValue({
				artifacts: [
					{
						name: 'skill-a',
						scope: 'global' as const,
						agents: ['claude-code'] as AgentType[],
						version: '1.0.0' as const,
						source: 'https://example.com',
						installedAt: '2026-01-01T00:00:00Z',
						method: 'copy' as const,
					},
				],
			});
		});

		describe('When remove runs', () => {
			it('Then rmSync is called with global dir path', async () => {
				await remove('skill-a');
				expect(mockRmSync).toHaveBeenCalledWith(
					'/mock/home/.claude/skills/skill-a',
					{ recursive: true, force: true },
				);
			});

			it('Then removeLockEntry called with global scope', async () => {
				await remove('skill-a');
				expect(mockRemoveLockEntry).toHaveBeenCalledWith('global', 'skill-a');
			});
		});
	});

	describe('Given name in both project and global lock', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({
				artifacts: [
					{
						name: 'skill-a',
						scope: 'project' as const,
						agents: ['claude-code'] as AgentType[],
						version: '1.0.0' as const,
						source: 'https://example.com',
						installedAt: '2026-01-01T00:00:00Z',
						method: 'copy' as const,
					},
				],
			});
			mockReadGlobalLock.mockReturnValue({
				artifacts: [
					{
						name: 'skill-a',
						scope: 'global' as const,
						agents: ['claude-code'] as AgentType[],
						version: '1.0.0' as const,
						source: 'https://example.com',
						installedAt: '2026-01-01T00:00:00Z',
						method: 'copy' as const,
					},
				],
			});
		});

		describe('When remove runs', () => {
			it('Then removeLockEntry called twice (once for each scope)', async () => {
				await remove('skill-a');
				expect(mockRemoveLockEntry).toHaveBeenCalledTimes(2);
				expect(mockRemoveLockEntry).toHaveBeenCalledWith('project', 'skill-a');
				expect(mockRemoveLockEntry).toHaveBeenCalledWith('global', 'skill-a');
			});
		});
	});
});

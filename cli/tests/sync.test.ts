import { cancel, confirm, isCancel, note, outro } from '@clack/prompts';
import type { Artifact } from '@flare/types';
import { fetchCatalog } from '../src/catalog.js';
import { sync } from '../src/commands/sync.js';
import { installArtifact } from '../src/installer.js';
import {
	readGlobalLock,
	readProjectLock,
	upsertLockEntry,
} from '../src/lock.js';

vi.mock('../src/lock.js', () => ({
	readProjectLock: vi.fn(),
	readGlobalLock: vi.fn(),
	upsertLockEntry: vi.fn(),
}));
vi.mock('../src/catalog.js', () => ({ fetchCatalog: vi.fn() }));
vi.mock('../src/installer.js', () => ({ installArtifact: vi.fn() }));
vi.mock('../src/agents.js', () => ({
	AGENTS: [
		{
			name: 'claude-code',
			displayName: 'Claude Code',
			directories: { skill: '.claude/skills' },
			globalDirectories: { skill: '/mock/home/.claude/skills' },
		},
	],
}));
vi.mock('@clack/prompts', () => ({
	intro: vi.fn(),
	outro: vi.fn(),
	cancel: vi.fn(),
	note: vi.fn(),
	confirm: vi.fn(),
	spinner: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
	isCancel: vi.fn(() => false),
}));

const mockReadProjectLock = vi.mocked(readProjectLock);
const mockReadGlobalLock = vi.mocked(readGlobalLock);
const mockUpsertLockEntry = vi.mocked(upsertLockEntry);
const mockFetchCatalog = vi.mocked(fetchCatalog);
const mockInstallArtifact = vi.mocked(installArtifact);
const mockCancel = vi.mocked(cancel);
const mockNote = vi.mocked(note);
const mockOutro = vi.mocked(outro);
const mockConfirm = vi.mocked(confirm);
const mockIsCancel = vi.mocked(isCancel);

const MOCK_ARTIFACT: Artifact = {
	name: 'skill-a',
	type: 'skill',
	version: '1.0.0',
	description: 'Test skill',
	path: 'skills/skill-a',
};

const MOCK_ENTRY = {
	name: 'skill-a',
	version: '1.0.0' as const,
	source: 'https://github.com/example/flare',
	installedAt: '2026-01-01T00:00:00.000Z',
	scope: 'project' as const,
	agents: ['claude-code'] as const,
	method: 'copy' as const,
};

function makeCatalog(artifacts: Artifact[]) {
	return {
		version: '1.0.0' as const,
		generated: '2026-07-21T00:00:00Z',
		artifacts,
	};
}

describe('sync', () => {
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.clearAllMocks();
		exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
			throw new Error('exit');
		}) as () => never);
		mockIsCancel.mockReturnValue(false);
		mockConfirm.mockResolvedValue(true);
		mockInstallArtifact.mockResolvedValue(undefined);
		mockFetchCatalog.mockResolvedValue(makeCatalog([MOCK_ARTIFACT]));
		mockReadProjectLock.mockReturnValue({ artifacts: [] });
		mockReadGlobalLock.mockReturnValue({ artifacts: [] });
	});

	afterEach(() => {
		exitSpy.mockRestore();
	});

	describe('Given both locks are empty', () => {
		describe('When sync runs', () => {
			it('Then cancel is called with "Nothing installed" and exits 0', async () => {
				await expect(sync()).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith(
					expect.stringContaining('Nothing installed'),
				);
				expect(exitSpy).toHaveBeenCalledWith(0);
			});
		});
	});

	describe('Given one project-scoped entry for claude-code and user confirms', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [MOCK_ENTRY] });
			mockConfirm.mockResolvedValue(true);
		});

		describe('When sync runs', () => {
			it('Then installArtifact is called with the correct project path', async () => {
				await sync();
				expect(mockInstallArtifact).toHaveBeenCalledWith(
					MOCK_ARTIFACT,
					'.claude/skills/skill-a',
				);
			});

			it('Then upsertLockEntry is called with an updated installedAt', async () => {
				await sync();
				expect(mockUpsertLockEntry).toHaveBeenCalledWith(
					'project',
					expect.objectContaining({ name: 'skill-a', scope: 'project' }),
				);
				const calledEntry = vi.mocked(mockUpsertLockEntry).mock.calls[0][1];
				expect(calledEntry.installedAt).not.toBe(MOCK_ENTRY.installedAt);
			});

			it('Then outro is called with synced count', async () => {
				await sync();
				expect(mockOutro).toHaveBeenCalledWith('1 artifact(s) synced.');
			});
		});
	});

	describe('Given an entry whose artifact is not in the catalog', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [MOCK_ENTRY] });
			mockFetchCatalog.mockResolvedValue(makeCatalog([]));
		});

		describe('When sync runs', () => {
			it('Then note is called with "no longer in the catalog — skipped"', async () => {
				await sync();
				expect(mockNote).toHaveBeenCalledWith(
					expect.stringContaining('no longer in the catalog — skipped'),
				);
			});

			it('Then installArtifact is not called', async () => {
				await sync();
				expect(mockInstallArtifact).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given user hits Ctrl-C on confirm (isCancel)', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [MOCK_ENTRY] });
			mockIsCancel.mockReturnValue(true);
		});

		describe('When sync runs', () => {
			it('Then cancel is called with "Sync cancelled" and exits 0', async () => {
				await expect(sync()).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith('Sync cancelled.');
				expect(exitSpy).toHaveBeenCalledWith(0);
			});
		});
	});

	describe('Given user declines confirm', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [MOCK_ENTRY] });
			mockConfirm.mockResolvedValue(false);
		});

		describe('When sync runs', () => {
			it('Then cancel is called with "Sync cancelled" and exits 0', async () => {
				await expect(sync()).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith('Sync cancelled.');
				expect(exitSpy).toHaveBeenCalledWith(0);
			});
		});
	});

	describe('Given installArtifact throws', () => {
		beforeEach(() => {
			mockReadProjectLock.mockReturnValue({ artifacts: [MOCK_ENTRY] });
			mockInstallArtifact.mockRejectedValue(new Error('Network failure'));
		});

		describe('When sync runs', () => {
			it('Then cancel is called with the error message and exits 1', async () => {
				await expect(sync()).rejects.toThrow('exit');
				expect(mockCancel).toHaveBeenCalledWith('Network failure');
				expect(exitSpy).toHaveBeenCalledWith(1);
			});
		});
	});
});

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { AgentType } from '@flare/types';
import {
	readGlobalLock,
	readProjectLock,
	removeLockEntry,
	upsertLockEntry,
} from '../src/lock.js';

vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));
vi.mock('node:fs', () => ({
	existsSync: vi.fn(),
	readFileSync: vi.fn(),
	writeFileSync: vi.fn(),
	mkdirSync: vi.fn(),
}));

const mockExistsSync = vi.mocked(existsSync);
const mockReadFileSync = vi.mocked(readFileSync);
const mockWriteFileSync = vi.mocked(writeFileSync);

const ENTRY_A = {
	name: 'skill-a',
	version: '1.0.0',
	source: 'https://github.com/org/repo',
	installedAt: '2026-01-01T00:00:00Z',
	scope: 'project' as const,
	agents: ['claude-code'] as AgentType[],
	method: 'copy' as const,
};
const ENTRY_B = {
	name: 'skill-b',
	version: '2.0.0',
	source: 'https://github.com/org/repo',
	installedAt: '2026-01-01T00:00:00Z',
	scope: 'project' as const,
	agents: ['claude-code'] as AgentType[],
	method: 'copy' as const,
};
const ENTRY_C = {
	name: 'skill-c',
	version: '3.0.0',
	source: 'https://github.com/org/repo',
	installedAt: '2026-01-01T00:00:00Z',
	scope: 'project' as const,
	agents: ['claude-code'] as AgentType[],
	method: 'copy' as const,
};

describe('readProjectLock', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given the lock file does not exist', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
		});

		describe('When readProjectLock is called', () => {
			it('Then returns an empty artifacts array', () => {
				expect(readProjectLock()).toEqual({ artifacts: [] });
			});
		});
	});

	describe('Given a valid lock file exists', () => {
		const saved = { artifacts: [ENTRY_A] };

		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(JSON.stringify(saved));
		});

		describe('When readProjectLock is called', () => {
			it('Then returns the parsed lock file', () => {
				expect(readProjectLock()).toEqual(saved);
			});
		});
	});
});

describe('readGlobalLock', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given the global lock file does not exist', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
		});

		describe('When readGlobalLock is called', () => {
			it('Then returns an empty artifacts array', () => {
				expect(readGlobalLock()).toEqual({ artifacts: [] });
			});
		});
	});
});

describe('upsertLockEntry', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given an empty lock file', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
		});

		describe('When upsertLockEntry is called with a new entry', () => {
			it('Then writes the entry to the lock', () => {
				upsertLockEntry('project', ENTRY_A);
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					'flare-lock.json',
					JSON.stringify({ artifacts: [ENTRY_A] }, null, 2),
					'utf-8',
				);
			});
		});
	});

	describe('Given a lock file with an existing entry', () => {
		const updated = { ...ENTRY_A, version: '1.1.0' as const };

		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({ artifacts: [ENTRY_A] }),
			);
		});

		describe('When upsertLockEntry is called with the same name', () => {
			it('Then replaces the existing entry', () => {
				upsertLockEntry('project', updated);
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					'flare-lock.json',
					JSON.stringify({ artifacts: [updated] }, null, 2),
					'utf-8',
				);
			});
		});
	});
});

describe('removeLockEntry', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('Given a lock with three entries', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({ artifacts: [ENTRY_A, ENTRY_B, ENTRY_C] }),
			);
		});

		describe('When removeLockEntry is called for entry B', () => {
			it('Then writeFileSync is called with only entries A and C', () => {
				removeLockEntry('project', 'skill-b');
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					'flare-lock.json',
					JSON.stringify({ artifacts: [ENTRY_A, ENTRY_C] }, null, 2),
					'utf-8',
				);
			});
		});
	});

	describe('Given a lock with three entries and no matching name', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({ artifacts: [ENTRY_A, ENTRY_B, ENTRY_C] }),
			);
		});

		describe('When removeLockEntry is called with a non-existent name', () => {
			it('Then writeFileSync is called with all three entries unchanged', () => {
				removeLockEntry('project', 'skill-z');
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					'flare-lock.json',
					JSON.stringify({ artifacts: [ENTRY_A, ENTRY_B, ENTRY_C] }, null, 2),
					'utf-8',
				);
			});
		});
	});

	describe('Given the lock file does not exist', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
		});

		describe('When removeLockEntry is called', () => {
			it('Then does not write anything', () => {
				removeLockEntry('project', 'skill-a');
				expect(mockWriteFileSync).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given a global-scoped lock with one entry', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({ artifacts: [ENTRY_A] }),
			);
		});

		describe('When removeLockEntry is called with global scope', () => {
			it('Then writes to the global lock path', () => {
				removeLockEntry('global', 'skill-a');
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					'/mock/home/.flare/flare-lock.json',
					JSON.stringify({ artifacts: [] }, null, 2),
					'utf-8',
				);
			});
		});
	});
});

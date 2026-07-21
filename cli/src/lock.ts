import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { LockEntry, LockFile } from '@flare/types';

const PROJECT_LOCK = 'flare-lock.json';
const GLOBAL_LOCK = join(homedir(), '.flare', 'flare-lock.json');

function readLock(path: string): LockFile {
	if (!existsSync(path)) return { artifacts: [] };
	try {
		return JSON.parse(readFileSync(path, 'utf-8')) as LockFile;
	} catch {
		return { artifacts: [] };
	}
}

function writeLock(path: string, lock: LockFile): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, JSON.stringify(lock, null, 2), 'utf-8');
}

export function readProjectLock(): LockFile {
	return readLock(PROJECT_LOCK);
}

export function readGlobalLock(): LockFile {
	return readLock(GLOBAL_LOCK);
}

export function upsertLockEntry(
	scope: 'project' | 'global',
	entry: LockEntry,
): void {
	const path = scope === 'project' ? PROJECT_LOCK : GLOBAL_LOCK;
	const lock = readLock(path);
	const idx = lock.artifacts.findIndex(
		(lockEntry) => lockEntry.name === entry.name,
	);
	if (idx >= 0) {
		lock.artifacts[idx] = entry;
	} else {
		lock.artifacts.push(entry);
	}
	writeLock(path, lock);
}

export function removeLockEntry(
	scope: 'project' | 'global',
	name: string,
): void {
	if (!name) return;
	const path = scope === 'project' ? PROJECT_LOCK : GLOBAL_LOCK;
	if (!existsSync(path)) return;
	const lock = readLock(path);
	writeLock(path, {
		artifacts: lock.artifacts.filter((entry) => entry.name !== name),
	});
}

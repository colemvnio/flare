import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FlareJson } from '@flare/types';
import { readConfig } from './config.js';

const CACHE_DIR = join(homedir(), '.flare');
const CACHE_PATH = join(CACHE_DIR, 'catalog-cache.json');

interface CacheEntry {
	fetchedAt: number;
	data: FlareJson;
}

function toRawUrl(remote: string): string {
	const { pathname } = new URL(remote);
	const [owner, repo] = pathname.split('/').filter(Boolean);
	return `https://raw.githubusercontent.com/${owner}/${repo}/main/flare.json`;
}

function readCache(): CacheEntry | null {
	if (!existsSync(CACHE_PATH)) return null;
	try {
		return JSON.parse(readFileSync(CACHE_PATH, 'utf-8')) as CacheEntry;
	} catch {
		return null;
	}
}

function writeCache(data: FlareJson): void {
	mkdirSync(CACHE_DIR, { recursive: true });
	writeFileSync(
		CACHE_PATH,
		JSON.stringify({ fetchedAt: Date.now(), data }),
		'utf-8',
	);
}

function isFresh(entry: CacheEntry, ttl: number): boolean {
	return Date.now() - entry.fetchedAt < ttl * 1000;
}

export function readCatalogCache(): FlareJson | null {
	const config = readConfig();
	const cached = readCache();
	if (cached === null || !isFresh(cached, config.cache.ttl)) return null;
	return cached.data;
}

// Returns cached data regardless of TTL — used by the footer update check.
export function readCatalogCacheAny(): FlareJson | null {
	const cached = readCache();
	return cached?.data ?? null;
}

export async function fetchCatalog(
	opts: { force?: boolean } = {},
): Promise<FlareJson> {
	const config = readConfig();
	const cached = readCache();

	if (!opts.force && cached !== null && isFresh(cached, config.cache.ttl)) {
		return cached.data;
	}

	const url = toRawUrl(config.remote);
	const headers: Record<string, string> = config.githubToken
		? { Authorization: `Bearer ${config.githubToken}` }
		: {};
	const response = await fetch(url, { headers });

	if (!response.ok) {
		const hint =
			response.status === 404 && !config.githubToken
				? ' (no token configured — run `flare setup` to authenticate)'
				: '';
		throw new Error(
			`Failed to fetch catalog: ${response.status} ${response.statusText}${hint}`,
		);
	}

	const data = (await response.json()) as FlareJson;
	writeCache(data);
	return data;
}

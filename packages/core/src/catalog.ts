import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FlareJson } from '@flare/types';
import { readConfig } from './config.js';

const CACHE_DIR = join(homedir(), '.flare');
const CACHE_PATH = join(CACHE_DIR, 'catalog-cache.json');

const NEW_SKILL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface CacheEntry {
	fetchedAt: number;
	data: FlareJson;
	firstSeen: Record<string, number>;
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

function writeCache(data: FlareJson, prevFirstSeen: Record<string, number>): void {
	const now = Date.now();
	const isBaseline = Object.keys(prevFirstSeen).length === 0;
	const firstSeen: Record<string, number> = { ...prevFirstSeen };
	for (const artifact of data.artifacts) {
		if (!(artifact.name in firstSeen)) {
			// Baseline fetch: stamp 0 so existing skills never appear as new.
			// Subsequent fetches: real timestamp so genuinely new skills surface.
			firstSeen[artifact.name] = isBaseline ? 0 : now;
		}
	}
	mkdirSync(CACHE_DIR, { recursive: true });
	writeFileSync(
		CACHE_PATH,
		JSON.stringify({ fetchedAt: now, data, firstSeen }),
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

// Returns cached data regardless of TTL — used by the footer.
export function readCatalogCacheAny(): FlareJson | null {
	const cached = readCache();
	return cached?.data ?? null;
}

// Returns names of skills first seen within the last 7 days.
export function readNewSkills(): string[] {
	const cached = readCache();
	if (!cached?.firstSeen) return [];
	const cutoff = Date.now() - NEW_SKILL_WINDOW_MS;
	return Object.entries(cached.firstSeen)
		.filter(([, ts]) => ts > cutoff)
		.map(([name]) => name);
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
	writeCache(data, cached?.firstSeen ?? {});
	return data;
}

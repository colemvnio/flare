import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { FlareJson } from '@flare/types';
import { fetchCatalog } from '../src/catalog.js';
import {
	CATALOG_DEFAULT_REMOTE,
	CATALOG_RAW_BASE,
} from '../src/constants.js';

vi.mock('node:os', () => ({ homedir: () => '/mock/home' }));
vi.mock('node:fs', () => ({
	existsSync: vi.fn<() => boolean>(),
	readFileSync: vi.fn<() => string>(),
	writeFileSync: vi.fn<() => void>(),
	mkdirSync: vi.fn<() => void>(),
}));
vi.mock('../src/config.js', () => ({
	readConfig: () => ({
		remote: CATALOG_DEFAULT_REMOTE,
		defaultScope: 'project',
		defaultAgent: null,
		cache: { ttl: 300 },
	}),
}));

const mockExistsSync = vi.mocked(existsSync);
const mockReadFileSync = vi.mocked(readFileSync);
const mockWriteFileSync = vi.mocked(writeFileSync);

const CACHE_PATH = '/mock/home/.flare/catalog-cache.json';
const RAW_URL = `${CATALOG_RAW_BASE}/flare.json`;

const MOCK_CATALOG: FlareJson = {
	version: '1.0.0',
	generated: '2026-06-27T00:00:00Z',
	artifacts: [],
};

describe('fetchCatalog', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		vi.clearAllMocks();
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('Given the cache is empty', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
			mockFetch.mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(MOCK_CATALOG),
			});
		});

		describe('When fetchCatalog is called', () => {
			it('Then fetches from the raw GitHub URL', async () => {
				await fetchCatalog();
				expect(mockFetch).toHaveBeenCalledWith(RAW_URL, { headers: {} });
			});

			it('Then writes the result to the cache', async () => {
				await fetchCatalog();
				expect(mockWriteFileSync).toHaveBeenCalledWith(
					CACHE_PATH,
					expect.stringContaining('"data"'),
					'utf-8',
				);
			});

			it('Then returns the catalog data', async () => {
				expect(await fetchCatalog()).toEqual(MOCK_CATALOG);
			});
		});
	});

	describe('Given a fresh cache exists', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({ fetchedAt: Date.now(), data: MOCK_CATALOG }),
			);
		});

		describe('When fetchCatalog is called', () => {
			it('Then returns cached data without hitting the network', async () => {
				expect(await fetchCatalog()).toEqual(MOCK_CATALOG);
				expect(mockFetch).not.toHaveBeenCalled();
			});
		});
	});

	describe('Given a stale cache exists', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(true);
			mockReadFileSync.mockReturnValue(
				JSON.stringify({
					fetchedAt: Date.now() - 400_000,
					data: MOCK_CATALOG,
				}),
			);
			mockFetch.mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(MOCK_CATALOG),
			});
		});

		describe('When fetchCatalog is called', () => {
			it('Then re-fetches from the remote', async () => {
				await fetchCatalog();
				expect(mockFetch).toHaveBeenCalledWith(RAW_URL, { headers: {} });
			});
		});
	});

	describe('Given the remote returns an error response', () => {
		beforeEach(() => {
			mockExistsSync.mockReturnValue(false);
			mockFetch.mockResolvedValue({
				ok: false,
				status: 404,
				statusText: 'Not Found',
			});
		});

		describe('When fetchCatalog is called', () => {
			it('Then throws with the HTTP status in the message', async () => {
				await expect(fetchCatalog()).rejects.toThrow('404');
			});
		});
	});
});

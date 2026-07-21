import {
	forkRepo,
	getAuthenticatedUser,
	getUserOrgs,
	repoExists,
	waitForRepo,
} from '../src/github.js';

const TOKEN = 'ghp_test';

describe('getAuthenticatedUser', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	describe('Given a valid token', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ login: 'colemvnio' }),
			});
		});

		it('Then returns the GitHub username', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBe('colemvnio');
		});

		it('Then calls /user with Bearer auth', async () => {
			await getAuthenticatedUser(TOKEN);
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/user',
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${TOKEN}`,
					}),
				}),
			);
		});
	});

	describe('Given the API returns an error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 401 });
		});

		it('Then returns null', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBeNull();
		});
	});

	describe('Given fetch throws', () => {
		beforeEach(() => {
			mockFetch.mockRejectedValue(new Error('Network error'));
		});

		it('Then returns null', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBeNull();
		});
	});
});

describe('getUserOrgs', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	describe('Given the user belongs to orgs', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve([{ login: 'acme' }, { login: 'widget-co' }]),
			});
		});

		it('Then returns the org login names', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual(['acme', 'widget-co']);
		});

		it('Then calls /user/orgs with Bearer auth', async () => {
			await getUserOrgs(TOKEN);
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/user/orgs',
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${TOKEN}`,
					}),
				}),
			);
		});
	});

	describe('Given the user has no orgs', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () => Promise.resolve([]),
			});
		});

		it('Then returns an empty array', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual([]);
		});
	});

	describe('Given the API returns an error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 403 });
		});

		it('Then returns an empty array', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual([]);
		});
	});
});

describe('repoExists', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	it('Then returns true when the repo exists', async () => {
		mockFetch.mockResolvedValue({ ok: true });
		expect(await repoExists(TOKEN, 'acme', 'flare')).toBe(true);
	});

	it('Then returns false when the repo is missing', async () => {
		mockFetch.mockResolvedValue({ ok: false, status: 404 });
		expect(await repoExists(TOKEN, 'acme', 'flare')).toBe(false);
	});

	it('Then returns false when fetch throws', async () => {
		mockFetch.mockRejectedValue(new Error('Network error'));
		expect(await repoExists(TOKEN, 'acme', 'flare')).toBe(false);
	});
});

describe('forkRepo', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	describe('Given the fork succeeds for a personal account', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve({ html_url: 'https://github.com/testuser/flare' }),
			});
		});

		it('Then returns the fork html_url', async () => {
			expect(await forkRepo(TOKEN, 'colemvnio', 'flare')).toBe(
				'https://github.com/testuser/flare',
			);
		});

		it('Then POSTs without an organization field', async () => {
			await forkRepo(TOKEN, 'colemvnio', 'flare');
			const body = JSON.parse(mockFetch.mock.calls[0][1].body);
			expect(body).not.toHaveProperty('organization');
			expect(body.default_branch_only).toBe(true);
		});
	});

	describe('Given the fork targets an org', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve({ html_url: 'https://github.com/acme/flare' }),
			});
		});

		it('Then includes the organization field in the POST body', async () => {
			await forkRepo(TOKEN, 'colemvnio', 'flare', 'acme');
			const body = JSON.parse(mockFetch.mock.calls[0][1].body);
			expect(body.organization).toBe('acme');
		});
	});

	describe('Given the API returns an error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({
				ok: false,
				status: 403,
				statusText: 'Forbidden',
			});
		});

		it('Then throws with the status in the message', async () => {
			await expect(forkRepo(TOKEN, 'colemvnio', 'flare')).rejects.toThrow('403');
		});
	});
});

describe('waitForRepo', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	describe('Given the repo is immediately available', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: true });
		});

		it('Then resolves on the first poll', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 }),
			).resolves.toBeUndefined();
			expect(mockFetch).toHaveBeenCalledTimes(1);
		});

		it('Then calls the repos endpoint with auth', async () => {
			await waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 });
			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.github.com/repos/testuser/flare',
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: `Bearer ${TOKEN}`,
					}),
				}),
			);
		});
	});

	describe('Given the repo becomes available after a retry', () => {
		beforeEach(() => {
			mockFetch
				.mockResolvedValueOnce({ ok: false, status: 404 })
				.mockResolvedValue({ ok: true });
		});

		it('Then resolves after the second poll', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 5_000, pollMs: 0 }),
			).resolves.toBeUndefined();
			expect(mockFetch).toHaveBeenCalledTimes(2);
		});
	});

	describe('Given the repo never becomes available', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 404 });
		});

		it('Then throws a timeout error', async () => {
			await expect(
				waitForRepo(TOKEN, 'testuser', 'flare', { timeoutMs: 0, pollMs: 0 }),
			).rejects.toThrow('Timed out');
		});
	});
});

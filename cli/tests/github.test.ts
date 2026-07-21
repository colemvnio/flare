import {
	checkRepo,
	forkRepo,
	getAuthenticatedUser,
	getUserOrgs,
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
				json: () => Promise.resolve({ login: 'testuser' }),
			});
		});

		it('Then returns the GitHub username', async () => {
			expect(await getAuthenticatedUser(TOKEN)).toBe('testuser');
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

		it('Then returns ok:true with the org login names', async () => {
			const result = await getUserOrgs(TOKEN);
			expect(result).toEqual({ ok: true, orgs: ['acme', 'widget-co'] });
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

		it('Then returns ok:true with an empty array', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual({ ok: true, orgs: [] });
		});
	});

	describe('Given the API returns 403', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 403 });
		});

		it('Then returns ok:false with scopeError:true', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual({ ok: false, scopeError: true });
		});
	});

	describe('Given the API returns another error', () => {
		beforeEach(() => {
			mockFetch.mockResolvedValue({ ok: false, status: 500 });
		});

		it('Then returns ok:true with an empty array', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual({ ok: true, orgs: [] });
		});
	});

	describe('Given fetch throws', () => {
		beforeEach(() => {
			mockFetch.mockRejectedValue(new Error('Network error'));
		});

		it('Then returns ok:true with an empty array', async () => {
			expect(await getUserOrgs(TOKEN)).toEqual({ ok: true, orgs: [] });
		});
	});
});

describe('checkRepo', () => {
	let mockFetch: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		mockFetch = vi.fn();
		vi.stubGlobal('fetch', mockFetch);
	});

	afterEach(() => vi.unstubAllGlobals());

	it('Then returns "exists" when the repo is found', async () => {
		mockFetch.mockResolvedValue({ ok: true });
		expect(await checkRepo(TOKEN, 'acme', 'flare')).toBe('exists');
	});

	it('Then returns "not-found" on 404', async () => {
		mockFetch.mockResolvedValue({ ok: false, status: 404 });
		expect(await checkRepo(TOKEN, 'acme', 'flare')).toBe('not-found');
	});

	it('Then returns "error" on other HTTP errors', async () => {
		mockFetch.mockResolvedValue({ ok: false, status: 500 });
		expect(await checkRepo(TOKEN, 'acme', 'flare')).toBe('error');
	});

	it('Then returns "error" when fetch throws', async () => {
		mockFetch.mockRejectedValue(new Error('Network error'));
		expect(await checkRepo(TOKEN, 'acme', 'flare')).toBe('error');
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
			expect(await forkRepo(TOKEN, 'upstream-owner', 'flare')).toBe(
				'https://github.com/testuser/flare',
			);
		});

		it('Then POSTs without an organization field', async () => {
			await forkRepo(TOKEN, 'upstream-owner', 'flare');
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
			await forkRepo(TOKEN, 'upstream-owner', 'flare', 'acme');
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
				text: () => Promise.resolve(''),
			});
		});

		it('Then throws with the status in the message', async () => {
			await expect(forkRepo(TOKEN, 'upstream-owner', 'flare')).rejects.toThrow(
				'403',
			);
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
				waitForRepo(TOKEN, 'testuser', 'flare', {
					timeoutMs: 5_000,
					pollMs: 0,
				}),
			).resolves.toBeUndefined();
			expect(mockFetch).toHaveBeenCalledTimes(1);
		});

		it('Then calls the repos endpoint with auth', async () => {
			await waitForRepo(TOKEN, 'testuser', 'flare', {
				timeoutMs: 5_000,
				pollMs: 0,
			});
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
				waitForRepo(TOKEN, 'testuser', 'flare', {
					timeoutMs: 5_000,
					pollMs: 0,
				}),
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

import { execSync } from 'node:child_process';
import {
	cancel,
	confirm,
	intro,
	isCancel,
	note,
	outro,
	password,
	select,
	spinner,
} from '@clack/prompts';
import figlet from 'figlet';
import gradient from 'gradient-string';
import { readConfig, writeConfig } from '../config.js';
import {
	forkRepo,
	getAuthenticatedUser,
	waitForRepo,
} from '../github.js';

const CATALOG_OWNER = 'colemvnio';
const CATALOG_REPO = 'flare';

function renderBanner(): void {
	const art = figlet.textSync('FLARE', { font: 'Slant', width: 80 });
	console.log(
		gradient(['#ff9a00', '#ff6b35', '#f72585', '#7209b7']).multiline(art),
	);
	console.log();
}

function getGhToken(): string | null {
	try {
		return execSync('gh auth token', { encoding: 'utf-8' }).trim();
	} catch {
		return null;
	}
}

export async function setup(): Promise<void> {
	console.clear();
	renderBanner();

	intro('Welcome to Flare - AI skills for your whole team.');

	const provider = await select({
		message: 'Which Git provider are you using?',
		options: [
			{ value: 'github', label: 'GitHub', hint: 'supported' },
			{ value: 'gitlab', label: 'GitLab', hint: 'coming soon' },
		],
	});

	if (isCancel(provider)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	if (provider !== 'github') {
		cancel('GitLab support is coming soon.');
		process.exit(1);
	}

	const method = await select({
		message: 'How would you like to authenticate?',
		options: [
			{
				value: 'auto',
				label: 'Auto setup',
				hint: 'use your existing GitHub CLI login',
			},
			{
				value: 'manual',
				label: 'Enter a token',
				hint: 'paste a personal access token (PAT)',
			},
		],
	});

	if (isCancel(method)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	let token: string | null = null;

	if (method === 'auto') {
		const tokenSpin = spinner();
		tokenSpin.start('Fetching GitHub token…');
		token = getGhToken();

		if (!token) {
			tokenSpin.stop('Not found.');
			cancel(
				'GitHub CLI not found or not authenticated. Install from https://cli.github.com then run `gh auth login`.',
			);
			process.exit(1);
		}

		tokenSpin.stop('Token fetched.');
	} else {
		const input = await password({
			message: 'Paste your GitHub personal access token:',
		});

		if (isCancel(input) || !input.trim()) {
			cancel('Setup cancelled.');
			process.exit(0);
		}

		token = input.trim();
	}

	const verifySpin = spinner();
	verifySpin.start('Verifying token…');
	const username = await getAuthenticatedUser(token);

	if (!username) {
		verifySpin.stop('Token verification failed.');
		cancel('Invalid token. Check your PAT and try again.');
		process.exit(1);
	}

	verifySpin.stop('Token verified.');

	// Catalog setup
	const wantCatalog = await confirm({
		message: 'Set up your skills catalog on GitHub?',
	});

	if (isCancel(wantCatalog)) {
		cancel('Setup cancelled.');
		process.exit(0);
	}

	let remote: string | undefined;

	if (wantCatalog) {
		const catalogSpin = spinner();
		catalogSpin.start(`Forking ${CATALOG_OWNER}/${CATALOG_REPO}…`);
		try {
			const forkUrl = await forkRepo(token, CATALOG_OWNER, CATALOG_REPO);
			catalogSpin.message('Waiting for your catalog to be ready…');
			await waitForRepo(token, username, CATALOG_REPO);
			catalogSpin.stop('Catalog ready.');
			remote = forkUrl;
		} catch (err) {
			catalogSpin.stop('Failed.');
			cancel(err instanceof Error ? err.message : String(err));
			process.exit(1);
		}
	}

	const config = readConfig();
	try {
		writeConfig({
			...config,
			githubToken: token,
			...(remote ? { remote } : {}),
		});
	} catch {
		cancel(
			'Failed to write config to ~/.flare/config.json. Check directory permissions.',
		);
		process.exit(1);
	}

	const catalogNote = remote
		? `github.com/${username}/${CATALOG_REPO}`
		: config.remote;

	note(`Logged in as @${username} on github.com\nCatalog: ${catalogNote}`, 'Connected');
	outro("You're all set! Run `flare list` to see available skills.");
}

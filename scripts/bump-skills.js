#!/usr/bin/env node
// @ts-check
// Bumps version in SKILL.md frontmatter for each changed skill directory.
// Usage: node scripts/bump-skills.js <commit-subject> <commit-body> <skill-dir...>
// Bump type derived from conventional commit prefix in the subject line.

const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const SKILLS_DIR = 'skills';

/** @param {string} subject @param {string} body @returns {'major'|'minor'|'patch'} */
function bumpType(subject, body) {
	if (subject.includes('!:') || body.includes('BREAKING CHANGE')) return 'major';
	if (/^feat(\(.+\))?:/.test(subject)) return 'minor';
	return 'patch';
}

/** @param {string} version @param {'major'|'minor'|'patch'} type @returns {string} */
function bump(version, type) {
	const parts = version.split('.').map(Number);
	if (parts.length !== 3 || parts.some(Number.isNaN)) {
		throw new Error(`Invalid semver: "${version}"`);
	}
	let [major, minor, patch] = parts;
	if (type === 'major') { major++; minor = 0; patch = 0; }
	else if (type === 'minor') { minor++; patch = 0; }
	else { patch++; }
	return `${major}.${minor}.${patch}`;
}

/** @param {string} content @param {string} newVersion @returns {string} */
function rewriteVersion(content, newVersion) {
	return content.replace(/^(version:\s*)(.+)$/m, `$1${newVersion}`);
}

const [,, subject = '', body = '', ...skillDirs] = process.argv;

if (skillDirs.length === 0) {
	process.stdout.write('No skill directories provided — nothing to bump.\n');
	process.exit(0);
}

const type = bumpType(subject, body);
let bumped = 0;

for (const dir of skillDirs) {
	const skillPath = join(SKILLS_DIR, dir, 'SKILL.md');
	let content;
	try {
		content = readFileSync(skillPath, 'utf-8');
	} catch {
		process.stderr.write(`⚠ Skipped "${dir}": no SKILL.md found\n`);
		continue;
	}

	const match = content.match(/^version:\s*(.+)$/m);
	if (!match) {
		process.stderr.write(`⚠ Skipped "${dir}": no version field in frontmatter\n`);
		continue;
	}

	const oldVersion = match[1].trim();
	let newVersion;
	try {
		newVersion = bump(oldVersion, type);
	} catch (err) {
		process.stderr.write(`⚠ Skipped "${dir}": ${err.message}\n`);
		continue;
	}

	writeFileSync(skillPath, rewriteVersion(content, newVersion), 'utf-8');
	process.stdout.write(`  ${dir}: ${oldVersion} → ${newVersion} (${type})\n`);
	bumped++;
}

process.stdout.write(`Bumped ${bumped} skill(s) [${type}].\n`);

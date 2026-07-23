#!/usr/bin/env node
// @ts-check

const {
	readdirSync,
	readFileSync,
	writeFileSync,
	statSync,
} = require('node:fs');
const { join } = require('node:path');

const SKILLS_DIR = 'skills';
const OUTPUT = 'flare.json';
const REQUIRED = ['name', 'type', 'version', 'description'];

function parseFrontmatter(content) {
	const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
	if (!match) return null;
	const fields = {};
	for (const line of match[1].split(/\r?\n/)) {
		const pair = line.match(/^([\w-]+):\s*(.+)$/);
		if (!pair) continue;
		const [, key, val] = pair;
		fields[key] = val.trim();
	}
	return fields;
}

function coerceField(key, raw) {
	if (key === 'tags')
		return raw
			.split(',')
			.map((tag) => tag.trim())
			.filter(Boolean);
	if (key === 'internal') return raw === 'true';
	return raw;
}

const entries = readdirSync(SKILLS_DIR).filter((name) => {
	try {
		return statSync(join(SKILLS_DIR, name)).isDirectory();
	} catch {
		return false;
	}
});

const artifacts = [];
let warnCount = 0;

for (const dirName of entries) {
	const skillPath = join(SKILLS_DIR, dirName, 'SKILL.md');
	let raw;
	try {
		raw = readFileSync(skillPath, 'utf-8');
	} catch {
		process.stderr.write(`⚠ Skipped "${dirName}": no SKILL.md found\n`);
		warnCount++;
		continue;
	}

	const fm = parseFrontmatter(raw);
	if (!fm) {
		process.stderr.write(
			`⚠ Skipped "${dirName}": missing or invalid frontmatter\n`,
		);
		warnCount++;
		continue;
	}

	let valid = true;
	for (const field of REQUIRED) {
		if (!fm[field]) {
			process.stderr.write(
				`⚠ Skipped "${dirName}": missing required field "${field}"\n`,
			);
			warnCount++;
			valid = false;
			break;
		}
	}
	if (!valid) continue;

	const artifact = {
		name: fm.name,
		type: fm.type,
		version: fm.version,
		description: fm.description,
		path: `${SKILLS_DIR}/${dirName}`,
	};

	if (fm.workspace) artifact.workspace = fm.workspace;
	if (fm.tags) artifact.tags = coerceField('tags', fm.tags);
	if (fm.internal !== undefined)
		artifact.internal = coerceField('internal', fm.internal);

	artifacts.push(artifact);
}

const output = {
	version: '1.0.0',
	generated: new Date().toISOString(),
	artifacts,
};

writeFileSync(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, 'utf-8');

const count = artifacts.length;
process.stdout.write(
	`Generated ${OUTPUT}: ${count} artifact${count === 1 ? '' : 's'}${warnCount > 0 ? `, ${warnCount} skipped` : ''}.\n`,
);

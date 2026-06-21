import type { ArtifactType, SemVerType } from '@flare/types';
import type { ValidationResult } from './interfaces/validation.js';

const VALID_TYPES: ArtifactType[] = ['skill'];
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;

function isValidName(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

function isValidType(value: unknown): value is ArtifactType {
	return (
		typeof value === 'string' && VALID_TYPES.includes(value as ArtifactType)
	);
}

function isValidVersion(value: unknown): value is SemVerType {
	return typeof value === 'string' && SEMVER_REGEX.test(value);
}

function isValidDescription(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

export function validateFrontmatter(
	data: Record<string, unknown>,
	filePath: string,
): ValidationResult {
	const errors = [];

	if (!isValidName(data.name)) {
		errors.push({ field: 'name', message: 'required, must be a string' });
	}

	if (!isValidType(data.type)) {
		errors.push({
			field: 'type',
			message: `required, must be one of: ${VALID_TYPES.join(', ')}`,
		});
	}

	if (!isValidVersion(data.version)) {
		errors.push({
			field: 'version',
			message: 'required, must be semver (e.g. 1.0.0)',
		});
	}

	if (!isValidDescription(data.description)) {
		errors.push({
			field: 'description',
			message: 'required, must be a string',
		});
	}

	if (errors.length > 0) {
		return { valid: false, errors };
	}

	return {
		valid: true,
		errors: [],
		artifact: {
			name: data.name as string,
			type: data.type as ArtifactType,
			version: data.version as SemVerType,
			description: data.description as string,
			path: filePath,
			workspace: data.workspace as string | undefined,
			tags: Array.isArray(data.tags) ? (data.tags as string[]) : undefined,
			internal: typeof data.internal === 'boolean' ? data.internal : undefined,
		},
	};
}

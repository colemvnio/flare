import type { Artifact } from '@flare/types';

export interface ValidationError {
	field: string;
	message: string;
}

export interface ValidationResult {
	valid: boolean;
	artifact?: Artifact;
	errors: ValidationError[];
}

import type { Artifact, SemVerType } from './artifact.js';

export interface FlareJson {
	version: SemVerType;
	generated: string;
	artifacts: Artifact[];
}

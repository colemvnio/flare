export type SemVerType = `${number}.${number}.${number}`;

export type ArtifactType = 'skill';

export interface Artifact {
	name: string;
	type: ArtifactType;
	version: SemVerType;
	description: string;
	path: string;
	workspace?: string;
	tags?: string[];
	internal?: boolean;
}

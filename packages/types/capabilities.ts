import type { Artifact } from './artifact.js';

export interface ListArtifactsOpts {
	type?: string;
	workspace?: string;
	tags?: string;
}

export interface CatalogCapabilities {
	listArtifacts(opts: ListArtifactsOpts): Promise<Artifact[]>;
	searchArtifacts(query: string): Promise<Artifact[]>;
	getArtifact(name: string): Promise<Artifact | null>;
}

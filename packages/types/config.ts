export interface FlareConfig {
	remote: string;
	defaultScope: 'project' | 'global';
	defaultAgent: string | null;
	githubToken?: string;
	workspace?: string;
	cache: {
		ttl: number;
	};
}

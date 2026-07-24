const JOKES: string[] = [
	// Classic
	'Why do programmers prefer dark mode? Because light attracts bugs.',
	'There are 10 types of people in the world: those who understand binary, and those who don\'t.',
	'A SQL query walks into a bar, walks up to two tables and asks: "Can I join you?"',
	'Why did the developer go broke? Because they used up all their cache.',
	'How many programmers does it take to change a light bulb? None — that\'s a hardware problem.',
	'99 little bugs in the code… take one down, patch it around… 127 little bugs in the code.',
	'Why do Java developers wear glasses? Because they don\'t C#.',
	'I\'d tell you a joke about recursion, but first you\'d have to hear this joke.',
	'What\'s a programmer\'s favorite place? The Foo Bar.',
	'An SEO expert walks into a bar, pub, tavern, public house, Irish pub, drinks, beer, alcohol…',
	'There\'s no place like 127.0.0.1.',
	'ERROR: Keyboard not found. Press any key to continue.',

	// Git
	'git commit -m "hopefully this works"',
	'git push --force: the nuclear option.',
	'git blame: the art of finding someone else to yell at.',
	'Git history: a detailed record of past mistakes and optimistic lies.',
	'git stash pop: "I wonder what past me was working on."',

	// Debugging
	'Debugging is like being a detective in a crime movie where you are also the murderer.',
	'The first rule of programming: if it works, don\'t touch it.',
	'It works on my machine. Ship the machine.',
	'// I have no idea why this works but don\'t touch it.',
	'TODO: fix this later — written 3 years ago.',
	'// This is a hack. A really ugly hack. But it works.',

	// Language jokes
	'Python: making whitespace matter since 1991.',
	'JavaScript: the only language where undefined is well-defined.',
	'TypeScript: JavaScript for people who like reading error novels.',
	'Rust: where the compiler is your most demanding code reviewer.',
	'PHP: it\'s not a bug, it\'s a quirk.',
	'CSS: it\'s never centered. Never.',

	// AI / LLM era
	'AI will take your job — right after it hallucinates a better résumé.',
	'"I asked an LLM to refactor my code. It apologized and wrote a poem instead."',
	'"Works on my machine." — AI, probably, since it has no machine.',
	'Copilot suggested it, the tests passed, production is on fire.',
	'Prompt engineering: convincing a robot to do what you actually meant.',

	// Culture
	'Algorithm: a word used by programmers when they don\'t want to explain what they did.',
	'A programmer\'s wife says "get milk, and if they have eggs, get a dozen." He returned with 12 gallons of milk.',
	'How do you comfort a JavaScript developer? You console them.',
	'Why do backend devs stay in the back? Trust issues.',
	'What\'s the difference between a developer and a pizza? A pizza can feed a family of four.',
	'I would love to change the world, but they won\'t give me the source code.',
	'A QA engineer walks into a bar and orders 0 beers. 99 beers. -1 beers. NULL beers. 2^32 beers. A lizard.',
	'"We\'ll fix it in post." — every developer ever, about production.',
	'Why did the programmer quit? They didn\'t get arrays.',
	'Stack Overflow: where solutions come from, but also where confidence goes to die.',
	'"Agile" is Latin for "we\'ll figure it out in the standup."',
	'The cloud: someone else\'s computer, billed by the millisecond.',
	'DevOps: making developers and operations equally unhappy since 2009.',
	'Microservices: turning a monolith problem into 47 distributed problems.',
	'Blockchain: a solution looking for a problem since 2008.',
];

export function randomJoke(): string {
	return JOKES[Math.floor(Math.random() * JOKES.length)] as string;
}

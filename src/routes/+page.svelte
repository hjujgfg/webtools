<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { RiTimerLine, RiArrowRightLine, RiToolsFill, RiImageLine } from 'remixicon-svelte';
	import { Button } from '$lib/components/ui/button';
	import HelpMenu from '$lib/components/navigation/HelpMenu.svelte';

	const tools = [
		{
			title: 'Focus Timer',
			description: 'A keyboard-centric Pomodoro-style timer for deep work sessions.',
			icon: RiTimerLine,
			href: '/timer',
			status: 'ready'
		},
		{
			title: 'ASCII Screensaver',
			description: 'Turn your images into dynamic, animated ASCII art screensavers.',
			icon: RiImageLine,
			href: '/ascii',
			status: 'ready'
		},
		{
			title: 'Unit Converter',
			description: 'Quickly convert between common units and measurements.',
			icon: RiToolsFill,
			href: '#',
			status: 'planned'
		},
		{
			title: 'JSON Formatter',
			description: 'Clean and format messy JSON strings instantly.',
			icon: RiToolsFill,
			href: '#',
			status: 'planned'
		}
	];
</script>

<HelpMenu />

<div class="flex min-h-screen flex-col items-center bg-zinc-50 px-4 py-16 dark:bg-zinc-950">
	<header class="mb-16 text-center">
		<h1 class="text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-5xl">
			Webtools
		</h1>
		<p class="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
			A suite of utility applications for daily tasks.
		</p>
	</header>

	<main class="grid w-full max-w-4xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
		{#each tools as tool}
			<Card.Root class="group flex flex-col transition-all hover:border-zinc-400 dark:hover:border-zinc-700">
				<Card.Header>
					<div class="mb-2 flex items-center gap-3">
						<div class="rounded-lg bg-zinc-100 p-2 dark:bg-zinc-900">
							<tool.icon class="h-6 w-6 text-zinc-900 dark:text-zinc-50" />
						</div>
						<Card.Title>{tool.title}</Card.Title>
					</div>
					<Card.Description>{tool.description}</Card.Description>
				</Card.Header>
				<Card.Content class="flex-grow" />
				<Card.Footer>
					{#if tool.status === 'ready'}
						<Button href={tool.href} class="w-full gap-2">
							Open Tool
							<RiArrowRightLine class="h-4 w-4 transition-transform group-hover:translate-x-1" />
						</Button>
					{:else}
						<Button variant="secondary" disabled class="w-full cursor-not-allowed">
							Coming Soon
						</Button>
					{/if}
				</Card.Footer>
			</Card.Root>
		{/each}
	</main>
</div>

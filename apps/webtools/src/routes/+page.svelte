<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { RiTimerLine, RiArrowRightLine, RiToolsFill, RiImageLine, RiBankLine } from 'remixicon-svelte';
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
			title: 'Mortgage Planner',
			description: 'Model fixed & flex rate blocks, lump-sum overpayments, and early exit break-even.',
			icon: RiBankLine,
			href: '/mortgage',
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

<div class="flex min-h-screen flex-col items-center bg-background text-foreground px-4 py-16">
	<header class="mb-16 text-center">
		<h1 class="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
			Webtools
		</h1>
		<p class="mt-4 text-lg text-muted-foreground">
			A suite of utility applications for daily tasks.
		</p>
	</header>

	<main class="grid w-full max-w-4xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
		{#each tools as tool}
			<Card.Root class="group flex flex-col transition-all hover:border-primary/60">
				<Card.Header>
					<div class="mb-2 flex items-center gap-3">
						<div class="rounded-md bg-secondary p-2 text-primary">
							<tool.icon class="h-6 w-6" />
						</div>
						<Card.Title>{tool.title}</Card.Title>
					</div>
					<Card.Description>{tool.description}</Card.Description>
				</Card.Header>
				<Card.Content class="flex-grow" />
				<Card.Footer>
					{#if tool.status === 'ready'}
						<Button href={tool.href} class="w-full gap-2 font-semibold">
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

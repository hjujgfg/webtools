<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { RiQuestionMark, RiCloseLine } from 'remixicon-svelte';
	import { fade, scale } from 'svelte/transition';

	interface Shortcut {
		key: string;
		label: string;
	}

	let { shortcuts = [] }: { shortcuts: Shortcut[] } = $props();
	let isOpen = $state(false);

	const globalShortcuts: Shortcut[] = [
		{ key: '/', label: 'Open Sidebar' },
		{ key: '?', label: 'Toggle Help' },
		{ key: 'Esc', label: 'Close / Blur' }
	];

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === '?' && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
			e.preventDefault();
			isOpen = !isOpen;
		}
		if (e.key === 'Escape' && isOpen) {
			isOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-4">
	{#if isOpen}
		<div 
			transition:scale={{ duration: 200, start: 0.95, opacity: 0 }}
			class="w-64 origin-bottom-right overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
		>
			<div class="flex items-center justify-between border-b border-zinc-100 p-4 dark:border-zinc-800">
				<h3 class="font-bold tracking-tight">Keyboard Shortcuts</h3>
				<Button variant="ghost" size="icon" onclick={() => isOpen = false} class="h-6 w-6">
					<RiCloseLine class="h-4 w-4" />
				</Button>
			</div>
			
			<div class="max-h-80 overflow-y-auto p-4">
				<div class="space-y-4">
					{#if shortcuts.length > 0}
						<section>
							<p class="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Tool Specific</p>
							<div class="space-y-2">
								{#each shortcuts as s}
									<div class="flex items-center justify-between text-sm">
										<span class="text-zinc-600 dark:text-zinc-400">{s.label}</span>
										<kbd class="rounded border bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-medium dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">{s.key}</kbd>
									</div>
								{/each}
							</div>
						</section>
					{/if}

					<section>
						<p class="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Global</p>
						<div class="space-y-2">
							{#each globalShortcuts as s}
								<div class="flex items-center justify-between text-sm">
									<span class="text-zinc-600 dark:text-zinc-400">{s.label}</span>
									<kbd class="rounded border bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-medium dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">{s.key}</kbd>
								</div>
							{/each}
						</div>
					</section> section>
				</div>
			</div>
		</div>
	{/if}

	<Button 
		size="icon" 
		variant="outline"
		onclick={() => isOpen = !isOpen}
		class="h-10 w-10 rounded-full bg-white/80 shadow-lg backdrop-blur hover:scale-110 active:scale-95 transition-all dark:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800"
	>
		<RiQuestionMark class="h-5 w-5" />
	</Button>
</div>

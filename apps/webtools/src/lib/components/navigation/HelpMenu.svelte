<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { RiQuestionMark, RiCloseLine } from 'remixicon-svelte';
	import { fade, scale } from 'svelte/transition';

	interface Shortcut {
		key: string;
		label: string;
	}

	let { shortcuts = [] }: { shortcuts?: Shortcut[] } = $props();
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
			class="w-64 origin-bottom-right overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-2xl"
		>
			<div class="flex items-center justify-between border-b border-border p-4">
				<h3 class="font-bold tracking-tight">Keyboard Shortcuts</h3>
				<Button variant="ghost" size="icon" onclick={() => isOpen = false} class="h-6 w-6 text-muted-foreground hover:text-foreground">
					<RiCloseLine class="h-4 w-4" />
				</Button>
			</div>
			
			<div class="max-h-80 overflow-y-auto p-4">
				<div class="space-y-4">
					{#if shortcuts.length > 0}
						<section>
							<p class="mb-2 text-[10px] font-bold uppercase tracking-widest text-primary">Tool Specific</p>
							<div class="space-y-2">
								{#each shortcuts as s}
									<div class="flex items-center justify-between text-sm">
										<span class="text-muted-foreground">{s.label}</span>
										<kbd class="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-warning">{s.key}</kbd>
									</div>
								{/each}
							</div>
						</section>
					{/if}

					<section>
						<p class="mb-2 text-[10px] font-bold uppercase tracking-widest text-primary">Global</p>
						<div class="space-y-2">
							{#each globalShortcuts as s}
								<div class="flex items-center justify-between text-sm">
									<span class="text-muted-foreground">{s.label}</span>
									<kbd class="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-warning">{s.key}</kbd>
								</div>
							{/each}
						</div>
					</section>
				</div>
			</div>
		</div>
	{/if}

	<Button 
		size="icon" 
		variant="outline"
		onclick={() => isOpen = !isOpen}
		class="h-10 w-10 rounded-full bg-card/85 shadow-lg backdrop-blur hover:scale-110 hover:border-primary hover:text-primary active:scale-95 transition-all border-border"
	>
		<RiQuestionMark class="h-5 w-5" />
	</Button>
</div>

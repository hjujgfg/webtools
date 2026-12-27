<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { 
		RiSunLine, 
		RiMoonLine, 
		RiComputerLine,
		RiCloseLine,
		RiSettings4Line
	} from 'remixicon-svelte';
	import { setMode, resetMode, mode, userPrefersMode } from 'mode-watcher';
	import { fade, scale } from 'svelte/transition';

	let { isOpen = false, onclose }: { isOpen: boolean, onclose: () => void } = $props();
</script>

{#if isOpen}
	<!-- Backdrop -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div 
		class="fixed inset-0 z-[60] bg-background/70 backdrop-blur-sm"
		onclick={onclose}
		transition:fade={{ duration: 200 }}
	></div>

	<!-- Settings Panel -->
	<div 
		class="fixed left-1/2 top-1/2 z-[70] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 p-4"
		transition:scale={{ duration: 200, start: 0.95 }}
	>
		<div class="overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-2xl">
			<div class="flex items-center justify-between border-b border-border p-4">
				<div class="flex items-center gap-2">
					<RiSettings4Line class="h-5 w-5 text-primary" />
					<h3 class="font-bold tracking-tight">Settings</h3>
				</div>
				<Button variant="ghost" size="icon" onclick={onclose} class="h-8 w-8 text-muted-foreground hover:text-foreground">
					<RiCloseLine class="h-5 w-5" />
				</Button>
			</div>

			<div class="p-6">
				<section class="space-y-4">
					<header>
						<p class="text-xs font-bold uppercase tracking-widest text-primary">Appearance</p>
						<p class="text-sm text-muted-foreground">Choose your preferred theme.</p>
					</header>

					<div class="grid grid-cols-3 gap-2">
						<Button 
							variant={userPrefersMode.current === 'light' ? 'default' : 'outline'} 
							class="flex flex-col gap-2 h-auto py-4"
							onclick={() => setMode('light')}
						>
							<RiSunLine class="h-5 w-5" />
							<span class="text-xs">Light</span>
						</Button>
						<Button 
							variant={userPrefersMode.current === 'dark' ? 'default' : 'outline'} 
							class="flex flex-col gap-2 h-auto py-4"
							onclick={() => setMode('dark')}
						>
							<RiMoonLine class="h-5 w-5" />
							<span class="text-xs">Dark</span>
						</Button>
						<Button 
							variant={userPrefersMode.current === 'system' ? 'default' : 'outline'} 
							class="flex flex-col gap-2 h-auto py-4"
							onclick={() => resetMode()}
						>
							<RiComputerLine class="h-5 w-5" />
							<span class="text-xs">System</span>
						</Button>
					</div>
				</section>
			</div>
		</div>
	</div>
{/if}

<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { 
		RiMenuLine, 
		RiTimerLine, 
		RiLayoutMasonryLine, 
		RiToolsFill,
		RiGithubFill,
		RiSettings4Line,
		RiCloseLine,
		RiImageLine
	} from 'remixicon-svelte';
	import { page } from '$app/state';
	import { fade, fly } from 'svelte/transition';
	import { goto } from '$app/navigation';
	import SettingsMenu from './SettingsMenu.svelte';

	let activeMenu = $state<'none' | 'sidebar' | 'settings'>('none');

	const navItems = [
		{ title: 'Dashboard', href: '/', icon: RiLayoutMasonryLine, shortcut: 'd' },
		{ title: 'Focus Timer', href: '/timer', icon: RiTimerLine, shortcut: 'f' },
		{ title: 'ASCII Screensaver', href: '/ascii', icon: RiImageLine, shortcut: 'a' },
	];

	const plannedItems = [
		{ title: 'Unit Converter', icon: RiToolsFill },
		{ title: 'JSON Formatter', icon: RiToolsFill },
	];

	function handleKeydown(e: KeyboardEvent) {
		// Toggle sidebar on '/' if not in an input
		if (e.key === '/') {
			const target = e.target as HTMLElement;
			if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
				e.preventDefault();
				if (activeMenu === 'sidebar') {
					activeMenu = 'none';
				} else {
					activeMenu = 'sidebar';
				}
			}
			return;
		}

		// Sidebar-specific shortcuts when open
		if (activeMenu === 'sidebar') {
			if (e.key === 'Escape') {
				activeMenu = 'none';
				return;
			}

			const item = navItems.find((i) => i.shortcut === e.key.toLowerCase());
			if (item) {
				e.preventDefault();
				activeMenu = 'none';
				goto(item.href);
			}
		}

		if (activeMenu === 'settings' && e.key === 'Escape') {
			activeMenu = 'none';
		}
	}

	function renderTitle(title: string, shortcut?: string) {
		if (!shortcut) return title;
		const index = title.toLowerCase().indexOf(shortcut.toLowerCase());
		if (index === -1) return title;

		return {
			before: title.slice(0, index),
			char: title[index],
			after: title.slice(index + 1)
		};
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Mobile/Global Trigger -->
<div class="fixed left-4 top-4 z-50">
	<Button 
		variant="outline" 
		size="icon" 
		onclick={() => activeMenu = 'sidebar'}
		class="h-10 w-10 rounded-full shadow-md bg-white/80 backdrop-blur dark:bg-zinc-900/80 border-zinc-200 dark:border-zinc-800"
	>
		<RiMenuLine class="h-5 w-5 text-zinc-900 dark:text-zinc-50" />
	</Button>
</div>

{#if activeMenu === 'sidebar'}
	<!-- Backdrop -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div 
		class="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-sm transition-opacity"
		onclick={() => activeMenu = 'none'}
		transition:fade={{ duration: 200 }}
	></div>

	<!-- Sidebar Panel -->
	<aside 
		class="fixed inset-y-0 left-0 z-50 w-72 bg-white p-6 shadow-2xl dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800"
		transition:fly={{ x: -300, duration: 300, opacity: 1 }}
	>
		<div class="flex h-full flex-col">
			<div class="mb-8 flex items-center justify-between">
				<div class="flex items-center gap-2">
					<div class="rounded bg-zinc-900 p-1 dark:bg-zinc-50">
						<RiToolsFill class="h-5 w-5 text-zinc-50 dark:text-zinc-900" />
					</div>
					<h2 class="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Webtools</h2>
				</div>
				<Button variant="ghost" size="icon" onclick={() => activeMenu = 'none'} class="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
					<RiCloseLine class="h-6 w-6" />
				</Button>
			</div>

			<nav class="flex-grow space-y-1">
				<p class="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Tools</p>
				{#each navItems as item}
					{@const parts = renderTitle(item.title, item.shortcut)}
					<a
						href={item.href}
						onclick={() => activeMenu = 'none'}
						class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
						class:bg-zinc-100={page.url.pathname === item.href}
						class:text-zinc-900={page.url.pathname === item.href}
						class:dark:bg-zinc-900={page.url.pathname === item.href}
						class:dark:text-zinc-50={page.url.pathname === item.href}
					>
						<item.icon class="h-5 w-5" />
						{#if typeof parts === 'string'}
							{parts}
						{:else}
							<span>
								{parts.before}<span class="underline underline-offset-4 decoration-yellow-400 decoration-2 font-bold text-zinc-900 dark:text-zinc-50">{parts.char}</span>{parts.after}
							</span>
						{/if}
					</a>
				{/each}

				<div class="mt-6 pt-6 border-t border-zinc-100 dark:border-zinc-800">
					<p class="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Upcoming</p>
					{#each plannedItems as item}
						<div class="flex items-center gap-3 px-3 py-2 text-sm font-medium text-zinc-400 dark:text-zinc-600 grayscale opacity-60">
							<item.icon class="h-5 w-5" />
							{item.title}
						</div>
					{/each}
				</div>
			</nav>

			<div class="mt-auto pt-6 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
				<a 
					href="https://github.com/hjujgfg/webtools" 
					target="_blank" 
					class="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
					aria-label="GitHub Repository"
				>
					<RiGithubFill class="h-5 w-5" />
				</a>
				<Button 
					variant="ghost" 
					size="icon" 
					class="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" 
					aria-label="Settings"
					onclick={() => activeMenu = 'settings'}
				>
					<RiSettings4Line class="h-5 w-5" />
				</Button>
			</div>
		</div>
	</aside>
{/if}

<SettingsMenu isOpen={activeMenu === 'settings'} onclose={() => activeMenu = 'none'} />

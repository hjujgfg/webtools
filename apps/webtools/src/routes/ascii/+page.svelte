<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { asciiGenerator } from '@webtools/shared/ascii';
	import { onMount, onDestroy } from 'svelte';
	import HelpMenu from '$lib/components/navigation/HelpMenu.svelte';
	import { RiUpload2Line, RiPlayFill, RiStopFill, RiSettings4Line, RiFullscreenLine } from 'remixicon-svelte';
	import { fade, scale } from 'svelte/transition';

	let fileInput = $state<HTMLInputElement>();
	let isAnimating = $state(true); // Start animating by default
	let showSettings = $state(false);

	onMount(() => {
		asciiGenerator.init();
		
		// Load default image
		const img = new Image();
		img.onload = () => {
			asciiGenerator.setImage(img);
			asciiGenerator.startAnimation();
		};
		img.src = '/ascii-default.jpg';

		const handleResize = () => {
			asciiGenerator.updateSize();
		};
		window.addEventListener('resize', handleResize);
		return () => window.removeEventListener('resize', handleResize);
	});

	onDestroy(() => {
		asciiGenerator.stopAnimation();
	});

	function handleFileUpload(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = (e) => {
				const img = new Image();
				img.onload = () => {
					asciiGenerator.setImage(img);
					if (!isAnimating) toggleAnimation();
				};
				img.src = e.target?.result as string;
			};
			reader.readAsDataURL(file);
		}
	}

	function toggleAnimation() {
		if (isAnimating) {
			asciiGenerator.stopAnimation();
			asciiGenerator.generate(true); // Render clean static image
		} else {
			asciiGenerator.startAnimation();
		}
		isAnimating = !isAnimating;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

		if (e.code === 'Space') {
			e.preventDefault();
			if (asciiGenerator.image) toggleAnimation();
		}
		if (e.key === 'u') {
			e.preventDefault();
			fileInput?.click();
		}
		if (e.key === 's') {
			e.preventDefault();
			showSettings = !showSettings;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="relative h-screen w-screen overflow-hidden bg-[#0B0E14] text-[#FF5500]">
	<!-- The ASCII Output (Full Screen) -->
	<div 
		class="h-full w-full overflow-hidden font-mono text-[10px] leading-[14px] whitespace-pre select-none flex items-start justify-start"
	>
		{#if asciiGenerator.asciiString}
			<div class="leading-[14px]">
				{asciiGenerator.asciiString}
			</div>
		{:else}
			<div class="flex h-full items-center justify-center text-muted-foreground">
				Loading visualizer...
			</div>
		{/if}
	</div>

	<!-- Floating Controls (Bottom Right) -->
	<div class="fixed bottom-6 right-20 z-40 flex items-center gap-2">
		<Button 
			size="icon" 
			variant="outline"
			onclick={toggleAnimation}
			class="h-10 w-10 rounded-full bg-card/85 border-border text-foreground backdrop-blur hover:border-primary hover:text-primary transition-all shadow-lg"
		>
			{#if isAnimating}
				<RiStopFill class="h-5 w-5" />
			{:else}
				<RiPlayFill class="h-5 w-5" />
			{/if}
		</Button>

		<Button 
			size="icon" 
			variant="outline"
			onclick={() => showSettings = !showSettings}
			class="h-10 w-10 rounded-full bg-card/85 border-border text-foreground backdrop-blur hover:border-primary hover:text-primary transition-all shadow-lg"
		>
			<RiSettings4Line class="h-5 w-5" />
		</Button>
	</div>

	<HelpMenu
		shortcuts={[
			{ key: 'u', label: 'Upload Image' },
			{ key: 'Space', label: 'Play/Pause' },
			{ key: 's', label: 'Toggle Settings' }
		]}
	/>

	<!-- Settings Modal -->
	{#if showSettings}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div 
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
			onclick={() => showSettings = false}
			transition:fade={{ duration: 200 }}
		>
			<div 
				class="w-full max-w-md p-6"
				onclick={(e) => e.stopPropagation()}
				transition:scale={{ duration: 200, start: 0.95 }}
			>
				<Card.Root>
					<Card.Header>
						<Card.Title>ASCII Settings</Card.Title>
						<Card.Description>Customize your screensaver</Card.Description>
					</Card.Header>
					<Card.Content class="space-y-4">
						<div class="space-y-2">
							<Label for="image-upload">Upload New Image</Label>
							<div class="flex gap-2">
								<input
									type="file"
									id="image-upload"
									accept="image/*"
									class="hidden"
									bind:this={fileInput}
									onchange={handleFileUpload}
								/>
								<Button variant="outline" class="w-full gap-2" onclick={() => fileInput?.click()}>
									<RiUpload2Line class="h-4 w-4" />
									Choose Image
								</Button>
							</div>
						</div>

						<div class="grid grid-cols-2 gap-4">
							<div class="space-y-2">
								<Label for="width">Width (chars)</Label>
								<Input id="width" type="number" bind:value={asciiGenerator.width} oninput={() => asciiGenerator.generate()} />
							</div>
							<div class="space-y-2">
								<Label for="height">Height (chars)</Label>
								<Input id="height" type="number" bind:value={asciiGenerator.height} oninput={() => asciiGenerator.generate()} />
							</div>
						</div>

						<Button variant="secondary" class="w-full gap-2" onclick={() => asciiGenerator.updateSize()}>
							<RiFullscreenLine class="h-4 w-4" />
							Recalculate Fullscreen
						</Button>
					</Card.Content>
					<Card.Footer>
						<Button class="w-full" onclick={() => showSettings = false}>Close</Button>
					</Card.Footer>
				</Card.Root>
			</div>
		</div>
	{/if}
</div>

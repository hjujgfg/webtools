<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { RiInformationLine } from 'remixicon-svelte';
	import { tick } from 'svelte';
	import { timer } from '$lib/timer.svelte';
	import HelpMenu from '$lib/components/navigation/HelpMenu.svelte';

	async function resetAndFocus() {
		timer.resetTimer();
		await tick();
		document.getElementById('topic')?.focus();
	}
</script>

<svelte:window
	onkeydown={async (e) => {
		if (
			e.code === 'Space' &&
			(timer.currentState === 'running' || timer.currentState === 'paused')
		) {
			timer.toggleTimer();
		}
		if (e.key === 'r') {
			e.preventDefault();
			resetAndFocus();
		}
		if (e.key === 'i' && !timer.isLocked) {
			const target = e.target as HTMLElement;
			if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
				e.preventDefault();
				document.getElementById('topic')?.focus();
			}
		}
	}}
/>

<HelpMenu 
	shortcuts={[
		{ key: '↵', label: 'Start / Next Field' },
		{ key: 'Space', label: 'Pause / Resume' },
		{ key: 'r', label: 'Reset Timer' },
		{ key: 'i', label: 'Focus Topic' },
	]} 
/>

<div class="flex min-h-screen items-center justify-center bg-background text-foreground">
	<Card.Root class="w-87.5">
		<Card.Header>
			<Card.Title>Timer</Card.Title>
			<Card.Description>Focus session</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="space-y-2">
				<Label for="topic">Session Topic</Label>
				<Input
					id="topic"
					bind:value={timer.topic}
					disabled={timer.isLocked}
					placeholder="What are you working on?"
					autofocus
					onkeydown={(e) => {
						if (e.key === 'Enter') document.getElementById('duration')?.focus();
						if (e.key === 'Escape') (e.target as HTMLElement).blur();
					}}
				/>
			</div>
			<div class="space-y-2">
				<Label for="duration">Duration (minutes)</Label>
				<Input
					id="duration"
					type="number"
					min="1"
					bind:value={timer.inputMinutes}
					disabled={timer.isLocked}
					onkeydown={(e) => {
						if (e.key === 'Enter' && timer.currentState !== 'running') timer.toggleTimer();
						if (e.key === 'Escape') (e.target as HTMLElement).blur();
					}}
				/>
			</div>

			<div
				class="py-4 text-center text-6xl font-bold tracking-tighter tabular-nums"
				class:text-destructive={timer.isOvertime}
				class:text-warning={timer.currentState === 'paused' && !timer.isOvertime}
			>
				{timer.isOvertime ? '+ ' : ''}{timer.minutes}:{timer.seconds}
			</div>
			<div
				class="my-6 h-6 w-full overflow-hidden rounded-sm bg-muted border border-border shadow-inner"
			>
				<div
					class="stripes-bg h-full transition-all duration-1000 ease-linear"
					class:stripes-paused={timer.currentState === 'paused' && !timer.isOvertime}
					class:stripes-overtime={timer.isOvertime}
					class:animate-stripes={timer.currentState === 'running'}
					style="width: {timer.progress}%"
				></div>
			</div>
		</Card.Content>
		<Card.Footer class="flex justify-between">
			<Button variant="outline" onclick={resetAndFocus}>Reset</Button>
			<Button class="font-semibold" onclick={() => timer.toggleTimer()}>
				{timer.currentState === 'running'
					? 'Pause'
					: timer.currentState === 'paused'
						? 'Resume'
						: 'Start Focus'}
			</Button>
		</Card.Footer>
	</Card.Root>
</div>

<style>
	.stripes-bg {
		background-color: #ff5500;
		background-image: repeating-linear-gradient(
			-45deg,
			transparent,
			transparent 20px,
			#0b0e14 20px,
			#0b0e14 40px
		);
		background-size: 56.57px 56.57px;
	}

	.stripes-paused {
		background-color: #f59e0b;
	}

	.stripes-overtime {
		background-color: #e63946;
	}

	.animate-stripes {
		animation: move-stripes 1.5s linear infinite;
	}

	@keyframes move-stripes {
		0% {
			background-position: 0 0;
		}
		100% {
			background-position: 56.57px 0;
		}
	}
</style>

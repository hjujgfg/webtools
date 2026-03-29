<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { RiInformationLine } from 'remixicon-svelte';
	import { onDestroy, tick } from 'svelte';
	import { Root, Trigger } from '$lib/components/ui/accordion';

	type TimerState = 'idle' | 'running' | 'paused';

	let inputMinutes = $state(25);
	let timeLeft = $state(1500);
	let topic = $state('');
	let currentState: TimerState = $state('idle');
	let timerInterval: ReturnType<typeof setInterval>;

	let isLocked = $derived(currentState !== 'idle');
	let isOvertime = $derived(timeLeft < 0);
	let absTime = $derived(Math.abs(timeLeft));
	let minutes = $derived(
		Math.floor(absTime / 60)
			.toString()
			.padStart(2, '0')
	);
	let seconds = $derived((absTime % 60).toString().padStart(2, '0'));
	let progress = $derived((absTime / (inputMinutes * 60)) * 100);

	$effect(() => {
		if (!isLocked && inputMinutes > 0) {
			timeLeft = inputMinutes * 60;
		}
	});

	function startInterval() {
		timerInterval = setInterval(() => {
			timeLeft--;
		}, 1000);
	}

	function toggleTimer() {
		if (currentState === 'idle' || currentState === 'paused') {
			currentState = 'running';
			startInterval();
		} else if (currentState === 'running') {
			currentState = 'paused';
			clearInterval(timerInterval);
		}
	}

	function resetTimer() {
		clearInterval(timerInterval);
		currentState = 'idle';
		timeLeft = inputMinutes * 60;
		document.getElementById('topic')?.focus();
	}

	onDestroy(() => {
		if (timerInterval) clearInterval(timerInterval);
	});
</script>

<svelte:window
	onkeydown={async (e) => {
		if (e.code === 'Space' && (currentState === 'running' || currentState === 'paused')) {
			toggleTimer();
		}
		if (e.key === 'r') {
			e.preventDefault();
			resetTimer();
			await tick();
			document.getElementById('topic')?.focus();
		}
	}}
/>

<div class="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
	<Card.Root class="w-87.5">
		<Card.Header>
			<Card.Title class="flex items-center justify-between">
				Timer
				<Tooltip.Root>
					<Tooltip.Trigger>
						<RiInformationLine
							class="h-4 w-4 text-muted-foreground transition-colors hover:text-foreground"
						/>
					</Tooltip.Trigger>
					<Tooltip.Content>
						<div class="space-y-1.5 text-sm">
							<p>
								<kbd
									class="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground"
									>↵ Enter</kbd
								> to jump / start
							</p>
							<p>
								<kbd
									class="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground"
									>Space</kbd
								> to pause
							</p>
							<p>
								<kbd
									class="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground"
									>r</kbd
								> to reset
							</p>
						</div>
					</Tooltip.Content>
				</Tooltip.Root>
			</Card.Title>
			<Card.Description>Focus session</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="space-y-2">
				<Label for="topic">Session Topic</Label>
				<Input
					id="topic"
					bind:value={topic}
					disabled={isLocked}
					placeholder="What are you working on?"
					autofocus
					onkeydown={(e) => e.key === 'Enter' && document.getElementById('duration')?.focus()}
				/>
			</div>
			<div class="space-y-2">
				<Label for="duration">Duration (minutes)</Label>
				<Input
					id="duration"
					type="number"
					min="1"
					bind:value={inputMinutes}
					disabled={isLocked}
					onkeydown={(e) => e.key === 'Enter' && currentState !== 'running' && toggleTimer()}
				/>
			</div>

			<div
				class="py-4 text-center text-6xl font-bold tracking-tighter tabular-nums"
				class:text-yellow-500={isOvertime}
			>
				{isOvertime ? '+ ' : ''}{minutes}:{seconds}
			</div>
			<div
				class="my-6 h-6 w-full overflow-hidden rounded-md bg-zinc-200 shadow-inner dark:bg-zinc-800"
			>
				<div
					class="stripes-bg h-full transition-all duration-1000 ease-linear"
					class:animate-stripes={currentState === 'running'}
					style="width: {progress}%"
				></div>
			</div>
		</Card.Content>
		<Card.Footer class="flex justify-between">
			<Button variant="outline" onclick={resetTimer}>Reset</Button>
			<Button onclick={toggleTimer}>
				{currentState === 'running'
					? 'Pause'
					: currentState === 'paused'
						? 'Resume'
						: 'Start Focus'}
			</Button>
		</Card.Footer>
	</Card.Root>
</div>

<style>
	.stripes-bg {
		background-color: #eab308;
		background-image: repeating-linear-gradient(
			-45deg,
			transparent,
			transparent 20px,
			#18181b 20px,
			#18181b 40px
		);
		background-size: 56.57px 56.57px;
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

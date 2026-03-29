<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { onDestroy } from 'svelte';

	let defaultStartMinutes = 25;

	let inputMinutes = $state(defaultStartMinutes);
	let timeLeft = $state(defaultStartMinutes * 60);
	let topic = $state('');
	let isRunning = $state(false);
	let timerInterval: ReturnType<typeof setInterval>;

	let isLocked = $derived(isRunning);
	let minutes = $derived(
		Math.floor(timeLeft / 60)
			.toString()
			.padStart(2, '0')
	);
	let seconds = $derived((timeLeft % 60).toString().padStart(2, '0'));
	let progress = $derived((timeLeft / (inputMinutes * 60)) * 100);

	$effect(() => {
		if (!isLocked && inputMinutes > 0) {
			timeLeft = inputMinutes * 60;
		}
	});

	function toggleTimer() {
		if (isRunning) {
			clearInterval(timerInterval);
			isRunning = false;
		} else {
			isRunning = true;
			timerInterval = setInterval(() => {
				if (timeLeft > 0) {
					timeLeft--;
				} else {
					clearInterval(timerInterval);
					isRunning = false;
				}
			}, 1000);
		}
	}

	function resetTimer() {
		clearInterval(timerInterval);
		isRunning = false;
		timeLeft = inputMinutes * 60;
	}

	onDestroy(() => {
		if (timerInterval) clearInterval(timerInterval);
	});
</script>

<div class="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
	<Card.Root class="w-[350px]">
		<Card.Header>
			<Card.Title>Pomodoro</Card.Title>
			<Card.Description>Focus session</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4">
			<div class="space-y-2">
				<Label for="topic">Session Topic</Label>
				<Input
					id="topic"
					bind:value={topic}
					disabled={isRunning}
					placeholder="What are you working on?"
				/>
			</div>
			<div class="space-y-2">
				<Label for="duration">Duration (minutes)</Label>
				<Input id="duration" type="number" min="1" bind:value={inputMinutes} disabled={isRunning} />
			</div>
			<div class="py-4 text-center text-6xl font-bold tracking-tighter tabular-nums">
				{minutes}:{seconds}
			</div>
			<div class="my-6 h-6 w-full overflow-hidden bg-zinc-200 shadow-inner dark:bg-zinc-800">
				<div
					class="stripes-bg h-full transition-all duration-1000 ease-linear"
					class:animate-stripes={isRunning}
					style="width: {progress}%"
				></div>
			</div>
		</Card.Content>
		<Card.Footer class="flex justify-between">
			<Button variant="outline" onclick={resetTimer}>Reset</Button>
			<Button onclick={toggleTimer}>
				{isRunning ? 'Pause' : 'Start Focus'}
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

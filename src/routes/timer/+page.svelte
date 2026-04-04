<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { RiInformationLine } from 'remixicon-svelte';
	import { tick } from 'svelte';
	import { timer } from '$lib/timer.svelte';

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
				class:text-yellow-500={timer.isOvertime}
			>
				{timer.isOvertime ? '+ ' : ''}{timer.minutes}:{timer.seconds}
			</div>
			<div
				class="my-6 h-6 w-full overflow-hidden rounded-md bg-zinc-200 shadow-inner dark:bg-zinc-800"
			>
				<div
					class="stripes-bg h-full transition-all duration-1000 ease-linear"
					class:animate-stripes={timer.currentState === 'running'}
					style="width: {timer.progress}%"
				></div>
			</div>
		</Card.Content>
		<Card.Footer class="flex justify-between">
			<Button variant="outline" onclick={resetAndFocus}>Reset</Button>
			<Button onclick={() => timer.toggleTimer()}>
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

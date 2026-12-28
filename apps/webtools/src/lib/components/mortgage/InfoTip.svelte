<script lang="ts">
	import * as Tooltip from '$lib/components/ui/tooltip';

	interface Props {
		title?: string;
		text: string;
		side?: 'top' | 'bottom' | 'left' | 'right';
	}

	let { title, text, side = 'top' }: Props = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger
		type="button"
		aria-label={title ? `Info: ${title}` : 'More info'}
		class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/70 font-mono text-[10px] font-bold leading-none text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-help"
	>
		?
	</Tooltip.Trigger>
	<Tooltip.Content
		{side}
		sideOffset={6}
		class="max-w-72 rounded-md border border-border bg-popover p-2.5 text-left text-[11px] leading-relaxed text-popover-foreground shadow-2xl"
		arrowClasses="bg-popover fill-popover border-b border-r border-border"
	>
		<div class="space-y-1">
			{#if title}
				<div class="font-bold text-primary">{title}</div>
			{/if}
			<p class="text-popover-foreground/90 font-normal">{text}</p>
		</div>
	</Tooltip.Content>
</Tooltip.Root>

<script lang="ts">
	import {
		formatMoney,
		formatMonths,
		type CurrencyCode,
		type MonthPoint,
		type SimulationResult
	} from '$lib/mortgage.svelte';
	import InfoTip from './InfoTip.svelte';

	interface Props {
		result: SimulationResult;
		currency: CurrencyCode;
		propertyPrice: number;
		highlightedBlockId?: string | null;
	}

	let { result, currency, propertyPrice, highlightedBlockId = null }: Props = $props();

	let showTotalPaid = $state(true);
	let showBaseline = $state(true);
	let showEquity = $state(true);
	let showBreakEven = $state(true);

	let hoveredMonth = $state<number | null>(null);
	let svgEl = $state<SVGSVGElement>();

	// Logical SVG viewBox coordinates
	const VB_W = 880;
	const VB_H = 400;
	const PAD_L = 74;
	const PAD_R = 24;
	const PAD_T = 28;
	const PAD_B = 42;
	const PLOT_W = VB_W - PAD_L - PAD_R;
	const PLOT_H = VB_H - PAD_T - PAD_B;

	const maxMonth = $derived(
		Math.max(12, result.baselinePayoffMonths, result.actualPayoffMonths)
	);

	const maxMoney = $derived.by(() => {
		let maxVal = Math.max(10000, propertyPrice);
		for (const p of result.points) {
			if (p.cumulativeTotalPaid > maxVal) maxVal = p.cumulativeTotalPaid;
			if (showBreakEven && p.breakEvenPrice > maxVal) maxVal = p.breakEvenPrice;
		}
		if (showBaseline) {
			for (const p of result.baselinePoints) {
				if (p.cumulativeTotalPaid > maxVal) maxVal = p.cumulativeTotalPaid;
			}
		}
		// Round up to a clean tick ceiling
		const step = maxVal > 1_000_000 ? 200_000 : maxVal > 400_000 ? 100_000 : 50_000;
		return Math.ceil((maxVal * 1.06) / step) * step;
	});

	function xScale(month: number): number {
		return PAD_L + (month / maxMonth) * PLOT_W;
	}

	function yScale(money: number): number {
		return PAD_T + PLOT_H - (money / maxMoney) * PLOT_H;
	}

	function buildPath(points: MonthPoint[], accessor: (p: MonthPoint) => number): string {
		if (points.length === 0) return '';
		// Sample cleanly if very large, always keeping block transitions, lump sums, and endpoints
		const cmds: string[] = [];
		for (let i = 0; i < points.length; i++) {
			const p = points[i];
			const x = xScale(p.month).toFixed(1);
			const y = yScale(accessor(p)).toFixed(1);
			cmds.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
		}
		return cmds.join(' ');
	}

	function buildAreaPath(points: MonthPoint[], accessor: (p: MonthPoint) => number): string {
		if (points.length === 0) return '';
		const line = buildPath(points, accessor);
		const lastX = xScale(points[points.length - 1].month).toFixed(1);
		const firstX = xScale(points[0].month).toFixed(1);
		const baseY = (PAD_T + PLOT_H).toFixed(1);
		return `${line} L${lastX},${baseY} L${firstX},${baseY} Z`;
	}

	const totalPaidPath = $derived(buildPath(result.points, (p) => p.cumulativeTotalPaid));
	const totalPaidArea = $derived(buildAreaPath(result.points, (p) => p.cumulativeTotalPaid));
	const equityPath = $derived(buildPath(result.points, (p) => p.cumulativePrincipalPaid));
	const breakEvenPath = $derived(buildPath(result.points, (p) => p.breakEvenPrice));
	const baselinePath = $derived(buildPath(result.baselinePoints, (p) => p.cumulativeTotalPaid));

	const yTicks = $derived.by(() => {
		const count = 5;
		return Array.from({ length: count + 1 }, (_, i) => (maxMoney / count) * i);
	});

	const xTicks = $derived.by(() => {
		const totalYears = Math.ceil(maxMonth / 12);
		const stepYears = totalYears <= 10 ? 2 : totalYears <= 25 ? 5 : 5;
		const ticks: number[] = [];
		for (let y = 0; y <= totalYears; y += stepYears) {
			if (y * 12 <= maxMonth) ticks.push(y * 12);
		}
		if (ticks[ticks.length - 1] !== maxMonth) {
			const lastDiff = maxMonth - ticks[ticks.length - 1];
			if (lastDiff >= 18) ticks.push(maxMonth);
		}
		return ticks;
	});

	const activeBlocks = $derived(
		result.blockSummaries.filter((b) => !b.unused && b.endMonth >= b.startMonth)
	);

	const hoveredPoint = $derived.by(() => {
		if (hoveredMonth === null) return null;
		const idx = Math.min(result.points.length - 1, Math.max(0, hoveredMonth));
		return result.points[idx] ?? null;
	});

	const hoveredBaselinePoint = $derived.by(() => {
		if (hoveredMonth === null) return null;
		const idx = Math.min(result.baselinePoints.length - 1, Math.max(0, hoveredMonth));
		return result.baselinePoints[idx] ?? null;
	});

	function handlePointerMove(e: PointerEvent) {
		if (!svgEl) return;
		const rect = svgEl.getBoundingClientRect();
		const relX = ((e.clientX - rect.left) / rect.width) * VB_W;
		const clampedX = Math.max(PAD_L, Math.min(PAD_L + PLOT_W, relX));
		const ratio = (clampedX - PAD_L) / PLOT_W;
		const targetMonth = Math.round(ratio * maxMonth);
		hoveredMonth = Math.min(result.actualPayoffMonths, Math.max(0, targetMonth));
	}

	function handlePointerLeave() {
		hoveredMonth = null;
	}

	const tooltipOnLeft = $derived(
		hoveredPoint !== null && xScale(hoveredPoint.month) > PAD_L + PLOT_W * 0.58
	);
</script>

<div class="flex flex-col gap-3">
	<!-- Legend / Series Toggles -->
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => (showTotalPaid = !showTotalPaid)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showTotalPaid
					? 'border-primary/60 bg-primary/10 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-[#FF5500]"></span>
				Total Paid
			</button>

			<button
				type="button"
				onclick={() => (showEquity = !showEquity)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showEquity
					? 'border-foreground/40 bg-secondary text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-foreground"></span>
				Principal / Equity
			</button>

			<button
				type="button"
				onclick={() => (showBreakEven = !showBreakEven)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showBreakEven
					? 'border-warning/60 bg-warning/10 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-[#F59E0B]"></span>
				Break-Even Price
			</button>

			<button
				type="button"
				onclick={() => (showBaseline = !showBaseline)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showBaseline
					? 'border-border bg-secondary/60 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-0.5 w-3 border-t-2 border-dashed border-muted-foreground"></span>
				No-Overpay Baseline
			</button>
		</div>

		<span class="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
			Hover chart for monthly breakdown
			<InfoTip
				title="Chart Lines & Bands"
				text="Total Paid (orange) = deposit + all payments & overpayments. Principal / Equity (white) = deposit + principal repaid; the gap to Total Paid is bank interest. Break-Even Price (amber) = Property Price + Interest Paid + Exit Fee. Shaded bands show Fixed vs. Flex rate blocks."
				side="bottom"
			/>
		</span>
	</div>

	<!-- Chart Container -->
	<div class="relative w-full overflow-hidden rounded-md border border-border bg-background/60">
		<svg
			bind:this={svgEl}
			viewBox="0 0 {VB_W} {VB_H}"
			class="block h-auto w-full select-none touch-none"
			role="img"
			aria-label="Mortgage amortization, total paid, equity, and break-even chart"
			onpointermove={handlePointerMove}
			onpointerleave={handlePointerLeave}
		>
			<defs>
				<linearGradient id="totalPaidGrad" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="#FF5500" stop-opacity="0.22" />
					<stop offset="100%" stop-color="#FF5500" stop-opacity="0.01" />
				</linearGradient>
			</defs>

			<!-- Rate Block Background Bands -->
			{#each activeBlocks as b, i}
				{@const x1 = xScale(Math.max(0, b.startMonth - 1))}
				{@const x2 = xScale(b.endMonth)}
				{@const rawW = Math.max(0, x2 - x1)}
				{@const isHighlighted = highlightedBlockId === b.blockId}
				{@const accent = b.type === 'flex' ? '#F59E0B' : '#FF5500'}
				{@const visW = isHighlighted ? Math.max(6, rawW) : rawW}
				{@const visX = isHighlighted && rawW < 6 ? Math.max(PAD_L, x1 - (6 - rawW) / 2) : x1}
				<rect
					x={visX}
					y={PAD_T}
					width={visW}
					height={PLOT_H}
					fill={isHighlighted ? accent : b.type === 'flex' ? '#F59E0B' : '#94A3B8'}
					fill-opacity={isHighlighted
						? '0.18'
						: highlightedBlockId
							? '0.02'
							: b.type === 'flex'
								? '0.06'
								: i % 2 === 0
									? '0.03'
									: '0.01'}
				/>
				{#if isHighlighted}
					<rect x={visX} y={PAD_T} width={visW} height="3" fill={accent} />
					<line
						x1={visX}
						y1={PAD_T}
						x2={visX}
						y2={PAD_T + PLOT_H}
						stroke={accent}
						stroke-width="1.5"
						opacity="0.9"
					/>
					<line
						x1={visX + visW}
						y1={PAD_T}
						x2={visX + visW}
						y2={PAD_T + PLOT_H}
						stroke={accent}
						stroke-width="1.5"
						opacity="0.9"
					/>
				{:else if i > 0}
					<line
						x1={x1}
						y1={PAD_T}
						x2={x1}
						y2={PAD_T + PLOT_H}
						stroke="var(--border)"
						stroke-width="1"
						stroke-dasharray="3 3"
					/>
				{/if}
				{#if isHighlighted}
					{@const labelX = Math.min(Math.max(visX + 4, PAD_L + 4), PAD_L + PLOT_W - 108)}
					<g transform="translate({labelX}, {PAD_T + 8})">
						<rect x="0" y="0" width="104" height="16" rx="2" fill={accent} />
						<text x="52" y="11" text-anchor="middle" fill="#0B0E14" font-size="9.5" font-weight="700">
							#{b.blockIndex + 1} {b.type.toUpperCase()} {b.annualRate}%
						</text>
					</g>
				{:else if rawW > 56}
					<text
						x={x1 + 6}
						y={PAD_T + 13}
						fill={b.type === 'flex' ? '#F59E0B' : 'var(--muted-foreground)'}
						font-size="10"
						font-weight="600"
						opacity={highlightedBlockId ? '0.4' : '1'}
					>
						{b.type.toUpperCase()} {b.annualRate}%
					</text>
				{/if}
			{/each}

			<!-- Horizontal Money Gridlines & Y Labels -->
			{#each yTicks as val}
				{@const y = yScale(val)}
				<line
					x1={PAD_L}
					y1={y}
					x2={PAD_L + PLOT_W}
					y2={y}
					stroke="var(--border)"
					stroke-width="1"
					opacity="0.65"
				/>
				<text
					x={PAD_L - 10}
					y={y + 4}
					text-anchor="end"
					fill="var(--muted-foreground)"
					font-size="11"
				>
					{formatMoney(val, currency, true)}
				</text>
			{/each}

			<!-- X-Axis Year Ticks -->
			{#each xTicks as m}
				{@const x = xScale(m)}
				<line
					x1={x}
					y1={PAD_T + PLOT_H}
					x2={x}
					y2={PAD_T + PLOT_H + 5}
					stroke="var(--border)"
					stroke-width="1"
				/>
				<text
					x={x}
					y={PAD_T + PLOT_H + 20}
					text-anchor="middle"
					fill="var(--muted-foreground)"
					font-size="11"
				>
					Yr {Math.round(m / 12)}
				</text>
			{/each}

			<!-- Baseline Line (No Overpayments) -->
			{#if showBaseline && baselinePath}
				<path
					d={baselinePath}
					fill="none"
					stroke="#64748B"
					stroke-width="1.75"
					stroke-dasharray="6 5"
				/>
			{/if}

			<!-- Break-Even Sale Price Line -->
			{#if showBreakEven && breakEvenPath}
				<path
					d={breakEvenPath}
					fill="none"
					stroke="#F59E0B"
					stroke-width="2"
					stroke-linejoin="round"
				/>
			{/if}

			<!-- Equity / Principal Built Line -->
			{#if showEquity && equityPath}
				<path
					d={equityPath}
					fill="none"
					stroke="var(--foreground)"
					stroke-width="1.75"
					stroke-linejoin="round"
					opacity="0.85"
				/>
			{/if}

			<!-- Cumulative Total Paid Area + Line -->
			{#if showTotalPaid && totalPaidPath}
				<path d={totalPaidArea} fill="url(#totalPaidGrad)" />
				<path
					d={totalPaidPath}
					fill="none"
					stroke="#FF5500"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
			{/if}

			<!-- Early Payoff Drop Line -->
			{#if result.actualPayoffMonths > 0}
				{@const px = xScale(result.actualPayoffMonths)}
				<line
					x1={px}
					y1={PAD_T}
					x2={px}
					y2={PAD_T + PLOT_H}
					stroke="#FF5500"
					stroke-width="1.5"
					stroke-dasharray="4 3"
				/>
				<g transform="translate({Math.min(px - 4, PAD_L + PLOT_W - 110)}, {PAD_T + PLOT_H - 18})">
					<rect x="-8" y="-12" width="118" height="18" rx="3" fill="#FF5500" />
					<text x="51" y="1" text-anchor="middle" fill="#0B0E14" font-size="10" font-weight="700">
						PAID OFF {formatMonths(result.actualPayoffMonths).toUpperCase()}
					</text>
				</g>
			{/if}

			<!-- Interactive Hover Crosshair & Points -->
			{#if hoveredPoint}
				{@const hx = xScale(hoveredPoint.month)}
				<line
					x1={hx}
					y1={PAD_T}
					x2={hx}
					y2={PAD_T + PLOT_H}
					stroke="var(--foreground)"
					stroke-width="1"
					opacity="0.55"
				/>

				{#if showBreakEven}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.breakEvenPrice)}
						r="4.5"
						fill="#F59E0B"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
				{#if showTotalPaid}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.cumulativeTotalPaid)}
						r="5"
						fill="#FF5500"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
				{#if showEquity}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.cumulativePrincipalPaid)}
						r="4"
						fill="var(--foreground)"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
			{/if}
		</svg>

		<!-- Floating HUD Tooltip -->
		{#if hoveredPoint}
			<div
				class="pointer-events-none absolute top-3 z-10 w-64 rounded-md border border-border bg-popover/95 p-3 text-xs shadow-2xl backdrop-blur-sm {tooltipOnLeft
					? 'left-4'
					: 'right-4'}"
			>
				<div class="mb-2 flex items-center justify-between border-b border-border pb-1.5">
					<span class="font-bold text-foreground">
						Month {hoveredPoint.month}
						<span class="text-muted-foreground font-normal">
							({formatMonths(hoveredPoint.month)})
						</span>
					</span>
					<span
						class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase {hoveredPoint.blockType ===
						'flex'
							? 'bg-warning/20 text-warning'
							: 'bg-primary/20 text-primary'}"
					>
						{hoveredPoint.blockType} {hoveredPoint.annualRate}%
					</span>
				</div>

				<div class="space-y-1 font-mono tabular-nums">
					<div class="flex justify-between">
						<span class="text-muted-foreground">Total Paid</span>
						<span class="font-semibold text-[#FF5500]">
							{formatMoney(hoveredPoint.cumulativeTotalPaid, currency)}
						</span>
					</div>
					<div class="flex justify-between">
						<span class="text-muted-foreground">Equity Built</span>
						<span class="font-semibold text-foreground">
							{formatMoney(hoveredPoint.cumulativePrincipalPaid, currency)}
						</span>
					</div>
					<div class="flex justify-between">
						<span class="text-muted-foreground">Remaining Loan</span>
						<span class="text-foreground">
							{formatMoney(hoveredPoint.remainingBalance, currency)}
						</span>
					</div>
					{#if hoveredPoint.month > 0}
						<div class="flex justify-between">
							<span class="text-muted-foreground">Month Payment</span>
							<span class="text-foreground">
								{formatMoney(hoveredPoint.basePayment, currency)}
								{#if hoveredPoint.overpayment > 0}
									<span class="text-[#FF5500]">
										+{formatMoney(hoveredPoint.overpayment, currency)}
									</span>
								{/if}
							</span>
						</div>
					{/if}

					<div class="my-1.5 border-t border-border pt-1.5">
						<div class="flex justify-between">
							<span class="text-muted-foreground">Break-Even Price</span>
							<span class="font-semibold text-[#F59E0B]">
								{formatMoney(hoveredPoint.breakEvenPrice, currency)}
							</span>
						</div>
						<div class="flex justify-between">
							<span class="text-muted-foreground">Overpaid (Int + Fee)</span>
							<span class="font-semibold text-[#E63946]">
								{formatMoney(hoveredPoint.lostMoney, currency)}
							</span>
						</div>
					</div>

					{#if hoveredBaselinePoint && hoveredBaselinePoint.remainingBalance > hoveredPoint.remainingBalance + 1}
						<div class="border-t border-border pt-1.5 flex justify-between text-[11px]">
							<span class="text-muted-foreground">Ahead of Baseline</span>
							<span class="font-semibold text-[#FF5500]">
								{formatMoney(
									hoveredBaselinePoint.remainingBalance - hoveredPoint.remainingBalance,
									currency
								)} less debt
							</span>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</div>

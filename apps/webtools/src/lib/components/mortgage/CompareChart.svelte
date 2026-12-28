<script lang="ts">
	import {
		formatMoney,
		formatMonths,
		type ComparePoint,
		type ComparisonResult,
		type CurrencyCode
	} from '$lib/mortgage.svelte';
	import InfoTip from './InfoTip.svelte';

	interface Props {
		comparison: ComparisonResult;
		currency: CurrencyCode;
	}

	let { comparison, currency }: Props = $props();

	let showOverpay = $state(true);
	let showInvest = $state(true);
	let showRent = $state(true);

	let hoveredMonth = $state<number | null>(null);
	let svgEl = $state<SVGSVGElement>();

	const VB_W = 880;
	const VB_H = 400;
	const PAD_L = 78;
	const PAD_R = 24;
	const PAD_T = 28;
	const PAD_B = 42;
	const PLOT_W = VB_W - PAD_L - PAD_R;
	const PLOT_H = VB_H - PAD_T - PAD_B;

	const maxMonth = $derived(
		Math.max(12, comparison.points[comparison.points.length - 1]?.month ?? 360)
	);

	const maxMoney = $derived.by(() => {
		let maxVal = 50_000;
		for (const p of comparison.points) {
			if (showOverpay && p.overpayNetWorth > maxVal) maxVal = p.overpayNetWorth;
			if (showInvest && p.investNetWorth > maxVal) maxVal = p.investNetWorth;
			if (showRent && p.rentNetWorth > maxVal) maxVal = p.rentNetWorth;
		}
		const step = maxVal > 2_000_000 ? 500_000 : maxVal > 800_000 ? 200_000 : 100_000;
		return Math.ceil((maxVal * 1.06) / step) * step;
	});

	function xScale(month: number): number {
		return PAD_L + (month / maxMonth) * PLOT_W;
	}

	function yScale(money: number): number {
		return PAD_T + PLOT_H - (Math.max(0, money) / maxMoney) * PLOT_H;
	}

	function buildPath(points: ComparePoint[], accessor: (p: ComparePoint) => number): string {
		if (points.length === 0) return '';
		const cmds: string[] = [];
		for (let i = 0; i < points.length; i++) {
			const p = points[i];
			const x = xScale(p.month).toFixed(1);
			const y = yScale(accessor(p)).toFixed(1);
			cmds.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
		}
		return cmds.join(' ');
	}

	const overpayPath = $derived(buildPath(comparison.points, (p) => p.overpayNetWorth));
	const investPath = $derived(buildPath(comparison.points, (p) => p.investNetWorth));
	const rentPath = $derived(buildPath(comparison.points, (p) => p.rentNetWorth));

	const yTicks = $derived.by(() => {
		const count = 5;
		return Array.from({ length: count + 1 }, (_, i) => (maxMoney / count) * i);
	});

	const xTicks = $derived.by(() => {
		const totalYears = Math.ceil(maxMonth / 12);
		const stepYears = totalYears <= 10 ? 2 : 5;
		const ticks: number[] = [];
		for (let y = 0; y <= totalYears; y += stepYears) {
			if (y * 12 <= maxMonth) ticks.push(y * 12);
		}
		if (ticks[ticks.length - 1] !== maxMonth && maxMonth - ticks[ticks.length - 1] >= 18) {
			ticks.push(maxMonth);
		}
		return ticks;
	});

	const hoveredPoint = $derived.by(() => {
		if (hoveredMonth === null) return null;
		const idx = Math.min(comparison.points.length - 1, Math.max(0, hoveredMonth));
		return comparison.points[idx] ?? null;
	});

	const killSwitchPoint = $derived.by(() => {
		if (comparison.investKillSwitchMonth === null) return null;
		return comparison.points[comparison.investKillSwitchMonth] ?? null;
	});

	function handlePointerMove(e: PointerEvent) {
		if (!svgEl) return;
		const rect = svgEl.getBoundingClientRect();
		const relX = ((e.clientX - rect.left) / rect.width) * VB_W;
		const clampedX = Math.max(PAD_L, Math.min(PAD_L + PLOT_W, relX));
		const ratio = (clampedX - PAD_L) / PLOT_W;
		hoveredMonth = Math.min(maxMonth, Math.max(0, Math.round(ratio * maxMonth)));
	}

	function handlePointerLeave() {
		hoveredMonth = null;
	}

	const tooltipOnLeft = $derived(
		hoveredPoint !== null && xScale(hoveredPoint.month) > PAD_L + PLOT_W * 0.56
	);
</script>

<div class="flex flex-col gap-3">
	<!-- Legend / Series Toggles -->
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={() => (showOverpay = !showOverpay)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showOverpay
					? 'border-primary/60 bg-primary/10 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-[#FF5500]"></span>
				Overpay Mortgage
			</button>

			<button
				type="button"
				onclick={() => (showInvest = !showInvest)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showInvest
					? 'border-warning/60 bg-warning/10 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-[#F59E0B]"></span>
				Min Mortgage + Invest
			</button>

			<button
				type="button"
				onclick={() => (showRent = !showRent)}
				class="inline-flex items-center gap-1.5 rounded border px-2 py-1 transition-colors cursor-pointer {showRent
					? 'border-[#38BDF8]/60 bg-[#38BDF8]/10 text-foreground'
					: 'border-border bg-transparent text-muted-foreground opacity-50'}"
			>
				<span class="h-2 w-2 rounded-full bg-[#38BDF8]"></span>
				Rent + Invest Leftovers
			</button>
		</div>

		<span class="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
			Net worth · identical monthly cash budget
			<InfoTip
				title="Comparison Methodology"
				text="Each line plots Net Worth = (Home Value − Remaining Debt) + After-Tax Investment Portfolio. All 3 strategies spend the exact same monthly cash budget (max of mortgage payment, overpayment, or indexed rent). Gains Tax is deducted only from investment profit, not your contributions. Hover any month to inspect Debt, Portfolio (net), and Rent."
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
			aria-label="Net worth comparison: Overpay Mortgage vs Min Mortgage + Invest vs Rent + Invest"
			onpointermove={handlePointerMove}
			onpointerleave={handlePointerLeave}
		>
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

			<!-- Strategy C: Rent + Invest -->
			{#if showRent && rentPath}
				<path
					d={rentPath}
					fill="none"
					stroke="#38BDF8"
					stroke-width="2.25"
					stroke-linejoin="round"
				/>
			{/if}

			<!-- Strategy B: Min Mortgage + Invest -->
			{#if showInvest && investPath}
				<path
					d={investPath}
					fill="none"
					stroke="#F59E0B"
					stroke-width="2.25"
					stroke-linejoin="round"
				/>
			{/if}

			<!-- Strategy A: Overpay Mortgage -->
			{#if showOverpay && overpayPath}
				<path
					d={overpayPath}
					fill="none"
					stroke="#FF5500"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
			{/if}

			<!-- Strategy B Kill-Switch Marker (Portfolio >= Remaining Loan) -->
			{#if showInvest && killSwitchPoint}
				{@const kx = xScale(killSwitchPoint.month)}
				{@const ky = yScale(killSwitchPoint.investNetWorth)}
				<line
					x1={kx}
					y1={PAD_T}
					x2={kx}
					y2={PAD_T + PLOT_H}
					stroke="#F59E0B"
					stroke-width="1"
					stroke-dasharray="4 3"
					opacity="0.7"
				/>
				<circle cx={kx} cy={ky} r="4.5" fill="#F59E0B" stroke="#0B0E14" stroke-width="1.5" />
				<g transform="translate({Math.min(kx + 6, PAD_L + PLOT_W - 146)}, {PAD_T + 8})">
					<rect x="0" y="0" width="140" height="16" rx="2" fill="#F59E0B" />
					<text x="70" y="11" text-anchor="middle" fill="#0B0E14" font-size="9.5" font-weight="700">
						CAN CLEAR LOAN {formatMonths(killSwitchPoint.month).toUpperCase()}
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

				{#if showRent}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.rentNetWorth)}
						r="4.5"
						fill="#38BDF8"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
				{#if showInvest}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.investNetWorth)}
						r="4.5"
						fill="#F59E0B"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
				{#if showOverpay}
					<circle
						cx={hx}
						cy={yScale(hoveredPoint.overpayNetWorth)}
						r="5"
						fill="#FF5500"
						stroke="#0B0E14"
						stroke-width="1.5"
					/>
				{/if}
			{/if}
		</svg>

		<!-- Floating HUD Tooltip -->
		{#if hoveredPoint}
			<div
				class="pointer-events-none absolute top-3 z-10 w-68 rounded-md border border-border bg-popover/95 p-3 text-xs shadow-2xl backdrop-blur-sm {tooltipOnLeft
					? 'left-4'
					: 'right-4'}"
			>
				<div class="mb-2 flex items-center justify-between border-b border-border pb-1.5">
					<span class="font-bold text-foreground">
						Month {hoveredPoint.month}
						<span class="font-normal text-muted-foreground">
							({formatMonths(hoveredPoint.month)})
						</span>
					</span>
					<span class="text-[10px] font-mono text-muted-foreground">
						Budget {formatMoney(hoveredPoint.monthlyBudget, currency)}/m
					</span>
				</div>

				<div class="space-y-1.5 font-mono tabular-nums">
					<div>
						<div class="flex justify-between">
							<span class="font-semibold text-[#FF5500]">Overpay</span>
							<span class="font-bold text-[#FF5500]">
								{formatMoney(hoveredPoint.overpayNetWorth, currency)}
							</span>
						</div>
						<div class="flex justify-between text-[10px] text-muted-foreground">
							<span>Debt {formatMoney(hoveredPoint.overpayDebt, currency, true)}</span>
							<span>Portfolio {formatMoney(hoveredPoint.overpayPortfolioAfterTax, currency, true)}</span>
						</div>
					</div>

					<div>
						<div class="flex justify-between">
							<span class="font-semibold text-[#F59E0B]">Min + Invest</span>
							<span class="font-bold text-[#F59E0B]">
								{formatMoney(hoveredPoint.investNetWorth, currency)}
							</span>
						</div>
						<div class="flex justify-between text-[10px] text-muted-foreground">
							<span>Debt {formatMoney(hoveredPoint.investDebt, currency, true)}</span>
							<span>Portfolio {formatMoney(hoveredPoint.investPortfolioAfterTax, currency, true)}</span>
						</div>
					</div>

					<div>
						<div class="flex justify-between">
							<span class="font-semibold text-[#38BDF8]">Rent + Invest</span>
							<span class="font-bold text-[#38BDF8]">
								{formatMoney(hoveredPoint.rentNetWorth, currency)}
							</span>
						</div>
						<div class="flex justify-between text-[10px] text-muted-foreground">
							<span>Rent {formatMoney(hoveredPoint.monthlyRent, currency)}/mo</span>
							<span>No debt</span>
						</div>
					</div>

					<div class="border-t border-border pt-1.5 flex justify-between text-[10px] text-muted-foreground">
						<span>Est. Home Value</span>
						<span class="text-foreground font-semibold">
							{formatMoney(hoveredPoint.propertyValue, currency)}
						</span>
					</div>
				</div>
			</div>
		{/if}
	</div>
</div>

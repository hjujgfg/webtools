<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import HelpMenu from '$lib/components/navigation/HelpMenu.svelte';
	import MortgageChart from '$lib/components/mortgage/MortgageChart.svelte';
	import CompareChart from '$lib/components/mortgage/CompareChart.svelte';
	import InfoTip from '$lib/components/mortgage/InfoTip.svelte';
	import {
		CURRENCY_SYMBOLS,
		createDefaultAutoScheduleConfig,
		createDefaultBlocks,
		createDefaultCompareConfig,
		createDefaultInputs,
		formatMoney,
		formatMonths,
		generateAutoSchedule,
		simulateInvestmentComparison,
		simulateMortgage,
		type AutoScheduleConfig,
		type CurrencyCode,
		type InvestCompareConfig,
		type MortgageInputs,
		type RateBlock,
		type StrategyId
	} from '$lib/mortgage.svelte';
	import {
		RiAddLine,
		RiAlertLine,
		RiArrowDownSLine,
		RiArrowUpSLine,
		RiBankLine,
		RiDeleteBin6Line,
		RiFlashlightLine
	} from 'remixicon-svelte';

	let viewMode = $state<'schedule' | 'compare'>('schedule');
	let inputs = $state<MortgageInputs>(createDefaultInputs());
	let blocks = $state<RateBlock[]>(createDefaultBlocks());
	let nextId = $state(5);
	let hoveredBlockId = $state<string | null>(null);
	let showGenerator = $state(false);
	let autoConfig = $state<AutoScheduleConfig>(createDefaultAutoScheduleConfig());
	let compareConfig = $state<InvestCompareConfig>(createDefaultCompareConfig());

	const presets: { label: string; config: Partial<AutoScheduleConfig> }[] = [
		{
			label: 'Conservative',
			config: { fixedYears: 4, extraMonthlyBudget: 200, recurringLumpSum: 0, lumpSumEveryYears: 4 }
		},
		{
			label: 'Balanced',
			config: { fixedYears: 4, extraMonthlyBudget: 500, recurringLumpSum: 10000, lumpSumEveryYears: 4 }
		},
		{
			label: 'Quickest Exit',
			config: { fixedYears: 3, extraMonthlyBudget: 1000, recurringLumpSum: 20000, lumpSumEveryYears: 3 }
		}
	];

	function applyPreset(partial: Partial<AutoScheduleConfig>) {
		autoConfig = { ...autoConfig, ...partial };
		runAutoGenerate();
	}

	function runAutoGenerate() {
		const generated = generateAutoSchedule(inputs, autoConfig);
		blocks = generated;
		nextId = generated.length + 1;
		hoveredBlockId = null;
	}

	const result = $derived(simulateMortgage(inputs, blocks));
	const comparison = $derived(simulateInvestmentComparison(inputs, result, compareConfig));

	const STRATEGY_LABELS: Record<StrategyId, string> = {
		overpay: 'Overpay Mortgage',
		invest: 'Min + Invest',
		rent: 'Rent + Invest'
	};

	const ltvPercent = $derived(
		inputs.propertyPrice > 0
			? Math.round((result.loanPrincipal / inputs.propertyPrice) * 100)
			: 0
	);

	const currencySymbol = $derived(CURRENCY_SYMBOLS[inputs.currency]);

	function addBlock() {
		const prev = blocks[blocks.length - 1];
		const nextType = prev?.type === 'fixed' ? 'flex' : 'fixed';
		blocks = [
			...blocks,
			{
				id: `block-${nextId++}`,
				type: nextType,
				durationValue: nextType === 'fixed' ? 3 : 1,
				durationUnit: nextType === 'fixed' ? 'years' : 'months',
				annualRate: nextType === 'fixed' ? 3.5 : 4.5,
				monthlyOverpayment: 0,
				lumpSum: 0,
				annualCapPercent: 10
			}
		];
	}

	function removeBlock(index: number) {
		if (blocks.length <= 1) return;
		blocks = blocks.filter((_, i) => i !== index);
	}

	function moveBlock(index: number, delta: -1 | 1) {
		const target = index + delta;
		if (target < 0 || target >= blocks.length) return;
		const copy = [...blocks];
		[copy[index], copy[target]] = [copy[target], copy[index]];
		blocks = copy;
	}

	function resetScenario() {
		inputs = createDefaultInputs();
		blocks = createDefaultBlocks();
		autoConfig = createDefaultAutoScheduleConfig();
		compareConfig = createDefaultCompareConfig();
	}

	function handleKeydown(e: KeyboardEvent) {
		const target = e.target as HTMLElement;
		if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
		if (e.key === 'a') {
			e.preventDefault();
			addBlock();
		}
		if (e.key === 'g') {
			e.preventDefault();
			showGenerator = !showGenerator;
		}
		if (e.key === 'v') {
			e.preventDefault();
			viewMode = viewMode === 'schedule' ? 'compare' : 'schedule';
		}
		if (e.key === 'r') {
			e.preventDefault();
			resetScenario();
		}
	}

	const currencies: CurrencyCode[] = ['EUR', 'GBP', 'USD'];
</script>

<svelte:head>
	<title>Mortgage Planner — Webtools</title>
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<HelpMenu
	shortcuts={[
		{ key: 'v', label: 'Switch Schedule / Invest' },
		{ key: 'g', label: 'Toggle Auto-Schedule' },
		{ key: 'a', label: 'Add Rate Block' },
		{ key: 'r', label: 'Reset Scenario' }
	]}
/>

<Tooltip.Provider delayDuration={120}>
<div class="min-h-screen bg-background text-foreground px-4 py-6 pl-16 sm:px-8 sm:pl-20">
	<div class="mx-auto max-w-7xl space-y-4">
		<!-- Header Bar -->
		<header class="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
			<div class="flex items-center gap-2.5">
				<div class="rounded bg-primary p-1.5 text-primary-foreground">
					<RiBankLine class="h-5 w-5" />
				</div>
				<div>
					<h1 class="text-xl font-bold tracking-tight sm:text-2xl">Mortgage Planner</h1>
					<p class="text-xs text-muted-foreground">
						Fixed &amp; flex rate blocks · overpayment term reduction · early exit break-even
					</p>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<div class="flex items-center rounded border border-border bg-card p-0.5 text-xs">
					<button
						type="button"
						onclick={() => (viewMode = 'schedule')}
						class="rounded-sm px-2.5 py-1 font-semibold transition-colors cursor-pointer {viewMode ===
						'schedule'
							? 'bg-primary text-primary-foreground'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						Schedule
					</button>
					<button
						type="button"
						onclick={() => (viewMode = 'compare')}
						class="rounded-sm px-2.5 py-1 font-semibold transition-colors cursor-pointer {viewMode ===
						'compare'
							? 'bg-primary text-primary-foreground'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						Overpay vs. Invest
					</button>
				</div>

				<div class="flex items-center rounded border border-border bg-card p-0.5 text-xs">
					{#each currencies as code}
						<button
							type="button"
							onclick={() => (inputs.currency = code)}
							class="rounded-sm px-2 py-1 font-mono font-semibold transition-colors cursor-pointer {inputs.currency ===
							code
								? 'bg-primary text-primary-foreground'
								: 'text-muted-foreground hover:text-foreground'}"
						>
							{CURRENCY_SYMBOLS[code]}
						</button>
					{/each}
				</div>

				<Button variant="outline" size="sm" onclick={resetScenario}>Reset</Button>
			</div>
		</header>

		<!-- Compact Global Parameters -->
		<section class="grid grid-cols-2 gap-3 rounded-md border border-border bg-card p-3 sm:grid-cols-4">
			<div class="space-y-1">
				<Label for="property-price" class="text-[11px] uppercase tracking-wider text-muted-foreground">
					Property Price ({currencySymbol})
				</Label>
				<Input
					id="property-price"
					type="number"
					min="1000"
					step="5000"
					bind:value={inputs.propertyPrice}
				/>
			</div>

			<div class="space-y-1">
				<div class="flex items-center justify-between">
					<Label for="initial-deposit" class="text-[11px] uppercase tracking-wider text-muted-foreground">
						Deposit ({currencySymbol})
					</Label>
					<span class="text-[10px] font-semibold text-primary">LTV {ltvPercent}%</span>
				</div>
				<Input
					id="initial-deposit"
					type="number"
					min="0"
					step="1000"
					bind:value={inputs.initialDeposit}
				/>
			</div>

			<div class="space-y-1">
				<Label for="term-years" class="text-[11px] uppercase tracking-wider text-muted-foreground">
					Term (Years)
				</Label>
				<Input
					id="term-years"
					type="number"
					min="1"
					max="45"
					step="1"
					bind:value={inputs.termYears}
				/>
			</div>

			<div class="space-y-1">
				<Label for="cancel-fee" class="text-[11px] uppercase tracking-wider text-muted-foreground">
					Exit / Cancel Fee ({currencySymbol})
				</Label>
				<Input
					id="cancel-fee"
					type="number"
					min="0"
					step="250"
					bind:value={inputs.cancellationFee}
				/>
			</div>
		</section>

		<!-- Main Split Workspace: Rate Block Cards (left) + KPIs & Graph (right) -->
		<div class="grid gap-4 lg:grid-cols-[380px_1fr] lg:items-start">
			<!-- Left Column: Rate Block Cards -->
			<section class="space-y-2.5">
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-xs font-bold uppercase tracking-widest text-muted-foreground">
						Blocks ({blocks.length})
					</h2>
					<div class="flex items-center gap-1.5">
						<Button
							size="sm"
							variant={showGenerator ? 'secondary' : 'outline'}
							onclick={() => (showGenerator = !showGenerator)}
							class="h-7 gap-1 px-2 text-xs font-semibold {showGenerator
								? 'border-primary/60 text-primary'
								: ''}"
						>
							<RiFlashlightLine class="h-3.5 w-3.5" />
							Auto-Schedule
						</Button>
						<Button size="sm" onclick={addBlock} class="h-7 gap-1 px-2 text-xs font-semibold">
							<RiAddLine class="h-3.5 w-3.5" />
							Add
						</Button>
					</div>
				</div>

				{#if showGenerator}
					<div class="rounded-md border border-primary/50 bg-card p-3 space-y-2.5">
						<div class="flex items-center justify-between gap-2">
							<span class="text-[10px] font-bold uppercase tracking-widest text-primary">
								Quick Presets
							</span>
							<div class="flex flex-wrap items-center gap-1">
								{#each presets as preset}
									<button
										type="button"
										onclick={() => applyPreset(preset.config)}
										class="rounded border border-border bg-secondary/70 px-2 py-0.5 text-[10px] font-semibold text-foreground hover:border-primary hover:text-primary transition-colors cursor-pointer"
									>
										{preset.label}
									</button>
								{/each}
							</div>
						</div>

						<div class="grid grid-cols-3 gap-2">
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">Fixed (yrs)</Label>
								<Input type="number" min="1" max="15" bind:value={autoConfig.fixedYears} />
							</div>
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">Fixed (%)</Label>
								<Input type="number" min="0" max="25" step="0.1" bind:value={autoConfig.fixedRate} />
							</div>
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">Cap (%/yr)</Label>
								<Input type="number" min="0" max="100" step="1" bind:value={autoConfig.fixedCapPercent} />
							</div>
						</div>

						<div class="grid grid-cols-3 gap-2">
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">Flex (%)</Label>
								<Input type="number" min="0" max="25" step="0.1" bind:value={autoConfig.flexRate} />
							</div>
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">
									Extra / Mo ({currencySymbol})
								</Label>
								<Input type="number" min="0" step="50" bind:value={autoConfig.extraMonthlyBudget} />
							</div>
							<div class="space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">
									Lump ({currencySymbol})
								</Label>
								<Input type="number" min="0" step="1000" bind:value={autoConfig.recurringLumpSum} />
							</div>
						</div>

						<div class="flex items-end justify-between gap-2 pt-0.5">
							<div class="w-28 space-y-1">
								<Label class="text-[10px] uppercase text-muted-foreground">Lump Every (yrs)</Label>
								<Input type="number" min="1" max="15" bind:value={autoConfig.lumpSumEveryYears} />
							</div>
							<Button size="sm" onclick={runAutoGenerate} class="h-8 flex-1 font-semibold">
								Generate Fixed + 1m Flex
							</Button>
						</div>
					</div>
				{/if}

				<div class="space-y-2.5 lg:max-h-[calc(100vh-235px)] lg:overflow-y-auto lg:pr-1">
					{#each blocks as block, i (block.id)}
						{@const summary = result.blockSummaries[i]}
						{@const isLast = i === blocks.length - 1}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div
							onmouseenter={() => (hoveredBlockId = block.id)}
							onmouseleave={() => {
								if (hoveredBlockId === block.id) hoveredBlockId = null;
							}}
							onfocusin={() => (hoveredBlockId = block.id)}
							onfocusout={() => {
								if (hoveredBlockId === block.id) hoveredBlockId = null;
							}}
							class="rounded-md border bg-card p-3 transition-colors {summary?.exceedsCap
								? 'border-destructive/70'
								: hoveredBlockId === block.id
									? block.type === 'flex'
										? 'border-warning/80'
										: 'border-primary/80'
									: summary?.unused
										? 'border-border/50 opacity-60'
										: 'border-border hover:border-primary/40'}"
						>
							<!-- Card Header -->
							<div class="mb-2.5 flex items-center justify-between gap-2">
								<div class="flex items-center gap-2 min-w-0">
									<span class="text-xs font-bold text-muted-foreground">#{i + 1}</span>
									<div class="inline-flex rounded border border-border bg-background p-0.5 text-[10px] font-bold">
										<button
											type="button"
											onclick={() => (block.type = 'fixed')}
											class="rounded-xs px-2 py-0.5 transition-colors cursor-pointer {block.type === 'fixed'
												? 'bg-primary text-primary-foreground'
												: 'text-muted-foreground hover:text-foreground'}"
										>
											FIXED
										</button>
										<button
											type="button"
											onclick={() => (block.type = 'flex')}
											class="rounded-xs px-2 py-0.5 transition-colors cursor-pointer {block.type === 'flex'
												? 'bg-warning text-warning-foreground'
												: 'text-muted-foreground hover:text-foreground'}"
										>
											FLEX
										</button>
									</div>

									{#if summary && !summary.unused}
										<span class="truncate text-[10px] text-muted-foreground tabular-nums">
											M{summary.startMonth}{summary.endMonth > summary.startMonth
												? `–${summary.endMonth}`
												: ''}
										</span>
									{:else}
										<span class="text-[10px] text-muted-foreground">Paid off prior</span>
									{/if}
								</div>

								<div class="flex items-center gap-0.5">
									<button
										type="button"
										onclick={() => moveBlock(i, -1)}
										disabled={i === 0}
										aria-label="Move block up"
										class="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 cursor-pointer"
									>
										<RiArrowUpSLine class="h-3.5 w-3.5" />
									</button>
									<button
										type="button"
										onclick={() => moveBlock(i, 1)}
										disabled={isLast}
										aria-label="Move block down"
										class="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 cursor-pointer"
									>
										<RiArrowDownSLine class="h-3.5 w-3.5" />
									</button>
									<button
										type="button"
										onclick={() => removeBlock(i)}
										disabled={blocks.length <= 1}
										aria-label="Delete block"
										class="rounded p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive disabled:opacity-30 cursor-pointer"
									>
										<RiDeleteBin6Line class="h-3.5 w-3.5" />
									</button>
								</div>
							</div>

							<!-- Row 1: Duration, Rate, Computed Monthly Payment -->
							<div class="grid grid-cols-3 gap-2">
								<div class="space-y-1">
									<div class="flex items-center justify-between">
										<Label class="text-[10px] uppercase text-muted-foreground">Duration</Label>
										<button
											type="button"
											onclick={() =>
												(block.durationUnit = block.durationUnit === 'years' ? 'months' : 'years')}
											class="text-[10px] font-bold uppercase text-primary hover:underline cursor-pointer"
										>
											{block.durationUnit === 'years' ? 'yrs' : 'mos'}
										</button>
									</div>
									<Input
										type="number"
										min="1"
										max={block.durationUnit === 'years' ? 45 : 540}
										bind:value={block.durationValue}
									/>
								</div>

								<div class="space-y-1">
									<Label class="text-[10px] uppercase text-muted-foreground">Rate (%)</Label>
									<Input
										type="number"
										min="0"
										max="25"
										step="0.1"
										bind:value={block.annualRate}
									/>
								</div>

								<div class="space-y-1">
									<span class="block text-[10px] uppercase text-muted-foreground">Base / Mo</span>
									<div class="flex h-8 items-center rounded-none border border-border/60 bg-background/60 px-2 text-xs font-semibold tabular-nums {summary && !summary.unused ? 'text-foreground' : 'text-muted-foreground'}">
										{summary && !summary.unused
											? formatMoney(summary.baseMonthlyPayment, inputs.currency)
											: 'Paid off'}
									</div>
								</div>
							</div>

							<!-- Row 2: Monthly Overpayment, Lump Sum, Cap (if Fixed) -->
							<div class="mt-2 grid gap-2 {block.type === 'fixed' ? 'grid-cols-3' : 'grid-cols-2'}">
								<div class="space-y-1">
									<Label class="text-[10px] uppercase text-muted-foreground">
										Extra / Mo ({currencySymbol})
									</Label>
									<Input
										type="number"
										min="0"
										step="50"
										bind:value={block.monthlyOverpayment}
									/>
								</div>

								<div class="space-y-1">
									<Label class="text-[10px] uppercase text-muted-foreground">
										Lump Sum ({currencySymbol})
									</Label>
									<Input
										type="number"
										min="0"
										step="1000"
										bind:value={block.lumpSum}
									/>
								</div>

								{#if block.type === 'fixed'}
									<div class="space-y-1">
										<Label class="text-[10px] uppercase text-muted-foreground">Cap (%/yr)</Label>
										<Input
											type="number"
											min="0"
											max="100"
											step="1"
											bind:value={block.annualCapPercent}
										/>
									</div>
								{/if}
							</div>

							{#if summary?.exceedsCap}
								<div class="mt-2 flex items-center gap-1.5 rounded bg-destructive/15 px-2 py-1 text-[11px] text-destructive">
									<RiAlertLine class="h-3.5 w-3.5 shrink-0" />
									<span>
										Over {block.annualCapPercent}%/yr fixed cap ({formatMoney(
											summary.maxYearlyOverpayment,
											inputs.currency
										)} vs {formatMoney(summary.maxCapAllowance, inputs.currency)}/yr)
									</span>
								</div>
							{:else if isLast}
								<p class="mt-1.5 text-[10px] text-muted-foreground">
									Final block carries forward at {block.annualRate}% until payoff.
								</p>
							{/if}
						</div>
					{/each}
				</div>
			</section>

			<!-- Right Column: Telemetry KPIs + Graph -->
			<section class="space-y-4">
				{#if viewMode === 'schedule'}
					<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Payoff Term</span>
									<InfoTip
										title="Payoff Term"
										text="Total time to reach €0 loan balance with your overpayments. 'Saved' is the time shaved off compared to the no-overpayment baseline."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-foreground">
									{formatMonths(result.actualPayoffMonths)}
								</div>
								<div class="text-[11px] font-semibold tabular-nums text-primary">
									{#if result.monthsSaved > 0}
										{formatMonths(result.monthsSaved)} saved
									{:else}
										Full {inputs.termYears}y term
									{/if}
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Total Interest</span>
									<InfoTip
										title="Total Interest"
										text="Total bank interest paid across the life of the loan. 'Saved' is the interest avoided thanks to your monthly extras and lump sums."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-foreground">
									{formatMoney(result.totalInterest, inputs.currency, true)}
								</div>
								<div class="text-[11px] font-semibold tabular-nums text-primary">
									{#if result.interestSaved > 0}
										{formatMoney(result.interestSaved, inputs.currency, true)} saved
									{:else}
										No overpayments
									{/if}
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Total Paid</span>
									<InfoTip
										title="Total Paid"
										text="Initial deposit + all base monthly payments + all overpayments. 'Loan' is the original borrowed principal (Property Price − Deposit)."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-foreground">
									{formatMoney(result.totalPaid, inputs.currency, true)}
								</div>
								<div class="text-[11px] tabular-nums text-muted-foreground">
									Loan {formatMoney(result.loanPrincipal, inputs.currency, true)}
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Final Break-Even</span>
									<InfoTip
										title="Break-Even Sale Price"
										text="Property Price + Total Interest + Exit Fee — the sale price needed to recover every euro put in. 'Overpaid' is total interest plus the static exit/cancellation fee."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-[#F59E0B]">
									{formatMoney(result.finalBreakEvenPrice, inputs.currency, true)}
								</div>
								<div class="text-[11px] font-semibold tabular-nums text-destructive">
									Overpaid {formatMoney(result.totalInterest + inputs.cancellationFee, inputs.currency, true)}
								</div>
							</Card.Content>
						</Card.Root>
					</div>

					<Card.Root class="p-4">
						<MortgageChart
							{result}
							currency={inputs.currency}
							propertyPrice={inputs.propertyPrice}
							highlightedBlockId={hoveredBlockId}
						/>
					</Card.Root>
				{:else}
					<!-- Market & Rent Assumptions -->
					<div class="grid grid-cols-2 gap-2.5 rounded-md border border-border bg-card p-3 sm:grid-cols-5">
						<div class="space-y-1">
							<Label class="text-[10px] uppercase tracking-wider text-muted-foreground">
								Invest Return (%)
							</Label>
							<Input
								type="number"
								min="-10"
								max="25"
								step="0.5"
								bind:value={compareConfig.expectedReturnPercent}
							/>
						</div>

						<div class="space-y-1">
							<Label class="text-[10px] uppercase tracking-wider text-muted-foreground">
								Gains Tax (%)
							</Label>
							<Input
								type="number"
								min="0"
								max="60"
								step="1"
								bind:value={compareConfig.taxRatePercent}
							/>
						</div>

						<div class="space-y-1">
							<Label class="text-[10px] uppercase tracking-wider text-muted-foreground">
								Home Growth (%)
							</Label>
							<Input
								type="number"
								min="-10"
								max="15"
								step="0.5"
								bind:value={compareConfig.propertyAppreciationPercent}
							/>
						</div>

						<div class="space-y-1">
							<Label class="text-[10px] uppercase tracking-wider text-muted-foreground">
								Initial Rent ({currencySymbol})
							</Label>
							<Input
								type="number"
								min="0"
								step="100"
								bind:value={compareConfig.initialRent}
							/>
						</div>

						<div class="space-y-1">
							<Label class="text-[10px] uppercase tracking-wider text-muted-foreground">
								Rent Infl. (%/yr)
							</Label>
							<Input
								type="number"
								min="0"
								max="15"
								step="0.5"
								bind:value={compareConfig.rentInflationPercent}
							/>
						</div>
					</div>

					<!-- Comparison KPI Strip -->
					<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
						<Card.Root class="gap-1 py-3 border-primary/50">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Winner @ Yr {inputs.termYears}</span>
									<InfoTip
										title="Apples-to-Apples Winner"
										text="Strategy with the highest net worth at the end of the mortgage term. Every strategy commits the exact same monthly cash budget (the highest of overpay payment, base payment, or indexed rent)."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div
									class="text-base font-bold leading-tight {comparison.winner === 'overpay'
										? 'text-[#FF5500]'
										: comparison.winner === 'invest'
											? 'text-[#F59E0B]'
											: 'text-[#38BDF8]'}"
								>
									{STRATEGY_LABELS[comparison.winner]}
								</div>
								<div class="text-[11px] font-semibold tabular-nums text-foreground">
									+{formatMoney(comparison.runnerUpMargin, inputs.currency, true)} lead
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Overpay Net Worth</span>
									<InfoTip
										title="Strategy A: Overpay Mortgage"
										text="Follows your rate blocks until early payoff, then invests all freed-up monthly cash for the remaining years. 'Beat rate' is the gross investment return needed (after Gains Tax %) to match your tax-free mortgage rate."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-[#FF5500]">
									{formatMoney(comparison.finalOverpayNetWorth, inputs.currency, true)}
								</div>
								<div class="text-[11px] tabular-nums text-muted-foreground">
									Beat rate &gt; {comparison.breakEvenGrossReturnPercent.toFixed(1)}% gross
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Min + Invest</span>
									<InfoTip
										title="Strategy B: Minimum Mortgage + Invest"
										text="Pays only the baseline minimum mortgage payment and invests every extra monthly euro & lump sum from Day 1. 'Can clear' is the month your after-tax investment portfolio first exceeds your remaining loan balance."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-[#F59E0B]">
									{formatMoney(comparison.finalInvestNetWorth, inputs.currency, true)}
								</div>
								<div class="text-[11px] tabular-nums text-muted-foreground">
									{#if comparison.investKillSwitchMonth !== null}
										Can clear @ {formatMonths(comparison.investKillSwitchMonth)}
									{:else}
										No early clear
									{/if}
								</div>
							</Card.Content>
						</Card.Root>

						<Card.Root class="gap-1 py-3">
							<Card.Header class="px-3 pb-0">
								<Card.Description class="flex items-center justify-between text-[10px] uppercase tracking-wider">
									<span>Rent + Invest</span>
									<InfoTip
										title="Strategy C: Rent + Invest Leftovers"
										text="Invests your initial deposit on Day 1 instead of buying, pays rent indexed up once per year by Rent Inflation %, and invests any leftover monthly budget. Net worth is your after-tax portfolio."
									/>
								</Card.Description>
							</Card.Header>
							<Card.Content class="px-3">
								<div class="text-xl font-bold tabular-nums text-[#38BDF8]">
									{formatMoney(comparison.finalRentNetWorth, inputs.currency, true)}
								</div>
								<div class="text-[11px] tabular-nums text-muted-foreground">
									End rent {formatMoney(comparison.finalMonthlyRent, inputs.currency)}/mo
								</div>
							</Card.Content>
						</Card.Root>
					</div>

					<Card.Root class="p-4">
						<CompareChart {comparison} currency={inputs.currency} />
					</Card.Root>
				{/if}
			</section>
		</div>
	</div>
</div>
</Tooltip.Provider>

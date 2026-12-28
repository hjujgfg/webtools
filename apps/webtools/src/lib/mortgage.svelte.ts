export type RateType = 'fixed' | 'flex';
export type DurationUnit = 'years' | 'months';
export type CurrencyCode = 'EUR' | 'GBP' | 'USD';

export interface RateBlock {
	id: string;
	type: RateType;
	durationValue: number;
	durationUnit: DurationUnit;
	annualRate: number;
	monthlyOverpayment: number;
	lumpSum: number;
	/** Annual overpayment cap as % of remaining balance (applies to 'fixed' blocks) */
	annualCapPercent: number;
}

export interface MortgageInputs {
	propertyPrice: number;
	initialDeposit: number;
	termYears: number;
	cancellationFee: number;
	currency: CurrencyCode;
}

export interface MonthPoint {
	month: number;
	blockIndex: number;
	blockId: string;
	blockType: RateType;
	annualRate: number;
	basePayment: number;
	overpayment: number;
	interestPaid: number;
	principalPaid: number;
	remainingBalance: number;
	cumulativeTotalPaid: number;
	cumulativePrincipalPaid: number;
	cumulativeInterestPaid: number;
	breakEvenPrice: number;
	lostMoney: number;
	exceedsCap: boolean;
}

export interface BlockSummary {
	blockId: string;
	blockIndex: number;
	type: RateType;
	annualRate: number;
	startMonth: number;
	endMonth: number;
	baseMonthlyPayment: number;
	exceedsCap: boolean;
	maxCapAllowance: number;
	maxYearlyOverpayment: number;
	reachedPayoff: boolean;
	unused: boolean;
}

export interface SimulationResult {
	points: MonthPoint[];
	baselinePoints: MonthPoint[];
	blockSummaries: BlockSummary[];
	loanPrincipal: number;
	originalTermMonths: number;
	actualPayoffMonths: number;
	baselinePayoffMonths: number;
	monthsSaved: number;
	totalPaid: number;
	baselineTotalPaid: number;
	totalInterest: number;
	baselineTotalInterest: number;
	interestSaved: number;
	startingMonthlyPayment: number;
	finalBreakEvenPrice: number;
}

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
	EUR: '€',
	GBP: '£',
	USD: '$'
};

export function calcMonthlyPayment(
	principal: number,
	annualRatePercent: number,
	remainingMonths: number
): number {
	if (principal <= 0 || remainingMonths <= 0) return 0;
	const monthlyRate = annualRatePercent / 100 / 12;
	if (monthlyRate <= 0) return principal / remainingMonths;
	const factor = Math.pow(1 + monthlyRate, remainingMonths);
	return (principal * (monthlyRate * factor)) / (factor - 1);
}

export function getBlockDurationMonths(block: RateBlock): number {
	const val = Math.max(1, Math.round(Number(block.durationValue) || 1));
	return block.durationUnit === 'years' ? val * 12 : val;
}

function runSchedule(
	inputs: MortgageInputs,
	blocks: RateBlock[],
	includeOverpayments: boolean
): { points: MonthPoint[]; blockSummaries: BlockSummary[] } {
	const propertyPrice = Math.max(0, Number(inputs.propertyPrice) || 0);
	const initialDeposit = Math.min(propertyPrice, Math.max(0, Number(inputs.initialDeposit) || 0));
	const termMonths = Math.max(1, Math.round((Number(inputs.termYears) || 1) * 12));
	const cancellationFee = Math.max(0, Number(inputs.cancellationFee) || 0);
	const loanPrincipal = Math.max(0, propertyPrice - initialDeposit);

	const safeBlocks: RateBlock[] =
		blocks.length > 0
			? blocks
			: [
					{
						id: 'fallback',
						type: 'flex',
						durationValue: inputs.termYears || 30,
						durationUnit: 'years',
						annualRate: 4.0,
						monthlyOverpayment: 0,
						lumpSum: 0,
						annualCapPercent: 10
					}
				];

	const firstBlock = safeBlocks[0];
	const points: MonthPoint[] = [
		{
			month: 0,
			blockIndex: 0,
			blockId: firstBlock.id,
			blockType: firstBlock.type,
			annualRate: firstBlock.annualRate,
			basePayment: 0,
			overpayment: 0,
			interestPaid: 0,
			principalPaid: 0,
			remainingBalance: loanPrincipal,
			cumulativeTotalPaid: initialDeposit,
			cumulativePrincipalPaid: initialDeposit,
			cumulativeInterestPaid: 0,
			breakEvenPrice: propertyPrice + cancellationFee,
			lostMoney: cancellationFee,
			exceedsCap: false
		}
	];

	const blockSummaries: BlockSummary[] = safeBlocks.map((b, idx) => ({
		blockId: b.id,
		blockIndex: idx,
		type: b.type,
		annualRate: b.annualRate,
		startMonth: 0,
		endMonth: 0,
		baseMonthlyPayment: 0,
		exceedsCap: false,
		maxCapAllowance: 0,
		maxYearlyOverpayment: 0,
		reachedPayoff: false,
		unused: true
	}));

	if (loanPrincipal <= 0) {
		return { points, blockSummaries };
	}

	let remainingBalance = loanPrincipal;
	let scheduledBalance = loanPrincipal;
	let cumulativeTotalPaid = initialDeposit;
	let cumulativePrincipalPaid = initialDeposit;
	let cumulativeInterestPaid = 0;

	let currentMonth = 0;
	let blockIndex = 0;
	let monthsIntoBlock = 0;

	let activeBlock = safeBlocks[0];
	let activeBlockDuration = getBlockDurationMonths(activeBlock);
	let currentBasePayment = calcMonthlyPayment(scheduledBalance, activeBlock.annualRate, termMonths);

	// Track fixed-block annual overpayment allowance in 12-month chunks
	let yearStartBalance = remainingBalance;
	let yearlyOverpaid = 0;

	blockSummaries[0].unused = false;
	blockSummaries[0].startMonth = 1;
	blockSummaries[0].baseMonthlyPayment = currentBasePayment;

	// Safety ceiling: never loop beyond 100 years (1200 months)
	const maxMonths = Math.max(termMonths * 2, 1200);

	while (remainingBalance > 0.01 && currentMonth < maxMonths) {
		// Advance to next block if current block duration finished (and there is a next block)
		if (monthsIntoBlock >= activeBlockDuration && blockIndex < safeBlocks.length - 1) {
			blockSummaries[blockIndex].endMonth = currentMonth;
			blockIndex += 1;
			monthsIntoBlock = 0;
			activeBlock = safeBlocks[blockIndex];
			activeBlockDuration = getBlockDurationMonths(activeBlock);

			const remainingScheduledMonths = Math.max(1, termMonths - currentMonth);
			// Compute base payment from scheduledBalance so earlier overpayments keep reducing the term
			const basisBalance = scheduledBalance > 0.01 ? scheduledBalance : remainingBalance;
			currentBasePayment = calcMonthlyPayment(
				basisBalance,
				activeBlock.annualRate,
				remainingScheduledMonths
			);

			yearStartBalance = remainingBalance;
			yearlyOverpaid = 0;

			blockSummaries[blockIndex].unused = false;
			blockSummaries[blockIndex].startMonth = currentMonth + 1;
			blockSummaries[blockIndex].baseMonthlyPayment = currentBasePayment;
		}

		// Reset 12-month cap tracker each new year within a block
		if (monthsIntoBlock > 0 && monthsIntoBlock % 12 === 0) {
			yearStartBalance = remainingBalance;
			yearlyOverpaid = 0;
		}

		currentMonth += 1;
		const isFirstMonthOfBlock = monthsIntoBlock === 0;
		monthsIntoBlock += 1;

		const monthlyRate = Math.max(0, Number(activeBlock.annualRate) || 0) / 100 / 12;

		// Advance un-overpaid scheduledBalance in parallel
		if (scheduledBalance > 0.01) {
			const schedInterest = scheduledBalance * monthlyRate;
			const schedPrincipal = Math.max(0, currentBasePayment - schedInterest);
			scheduledBalance = Math.max(0, scheduledBalance - schedPrincipal);
		}

		const interestForMonth = remainingBalance * monthlyRate;

		// Ensure payment at least covers interest + small principal if schedule exceeded original term
		const effectiveBasePayment = Math.min(
			remainingBalance + interestForMonth,
			Math.max(currentBasePayment, interestForMonth)
		);
		const basePrincipal = Math.max(0, effectiveBasePayment - interestForMonth);
		let balanceAfterBase = Math.max(0, remainingBalance - basePrincipal);

		let desiredOverpayment = 0;
		if (includeOverpayments) {
			const monthlyExtra = Math.max(0, Number(activeBlock.monthlyOverpayment) || 0);
			const lump = isFirstMonthOfBlock ? Math.max(0, Number(activeBlock.lumpSum) || 0) : 0;
			desiredOverpayment = monthlyExtra + lump;
		}

		const actualOverpayment = Math.min(balanceAfterBase, desiredOverpayment);
		remainingBalance = Math.max(0, balanceAfterBase - actualOverpayment);

		// Fixed cap check (warning only, does not clamp user intent)
		let exceedsCap = false;
		if (includeOverpayments && activeBlock.type === 'fixed' && actualOverpayment > 0) {
			yearlyOverpaid += actualOverpayment;
			const capPct = Math.max(0, Number(activeBlock.annualCapPercent) || 0);
			const allowance = yearStartBalance * (capPct / 100);
			const summary = blockSummaries[blockIndex];
			summary.maxCapAllowance = Math.max(summary.maxCapAllowance, allowance);
			summary.maxYearlyOverpayment = Math.max(summary.maxYearlyOverpayment, yearlyOverpaid);
			if (yearlyOverpaid > allowance + 0.01) {
				exceedsCap = true;
				summary.exceedsCap = true;
			}
		}

		const totalPrincipalThisMonth = basePrincipal + actualOverpayment;
		const totalOutflowThisMonth = interestForMonth + totalPrincipalThisMonth;

		cumulativeInterestPaid += interestForMonth;
		cumulativePrincipalPaid += totalPrincipalThisMonth;
		cumulativeTotalPaid += totalOutflowThisMonth;

		if (remainingBalance < 0.01) {
			remainingBalance = 0;
			blockSummaries[blockIndex].reachedPayoff = true;
		}
		blockSummaries[blockIndex].endMonth = currentMonth;

		points.push({
			month: currentMonth,
			blockIndex,
			blockId: activeBlock.id,
			blockType: activeBlock.type,
			annualRate: activeBlock.annualRate,
			basePayment: effectiveBasePayment,
			overpayment: actualOverpayment,
			interestPaid: interestForMonth,
			principalPaid: totalPrincipalThisMonth,
			remainingBalance,
			cumulativeTotalPaid,
			cumulativePrincipalPaid,
			cumulativeInterestPaid,
			breakEvenPrice: propertyPrice + cumulativeInterestPaid + cancellationFee,
			lostMoney: cumulativeInterestPaid + cancellationFee,
			exceedsCap
		});
	}

	return { points, blockSummaries };
}

export function simulateMortgage(inputs: MortgageInputs, blocks: RateBlock[]): SimulationResult {
	const propertyPrice = Math.max(0, Number(inputs.propertyPrice) || 0);
	const initialDeposit = Math.min(propertyPrice, Math.max(0, Number(inputs.initialDeposit) || 0));
	const loanPrincipal = Math.max(0, propertyPrice - initialDeposit);
	const originalTermMonths = Math.max(1, Math.round((Number(inputs.termYears) || 1) * 12));

	const actual = runSchedule(inputs, blocks, true);
	const baseline = runSchedule(inputs, blocks, false);

	const lastActual = actual.points[actual.points.length - 1];
	const lastBaseline = baseline.points[baseline.points.length - 1];

	const actualPayoffMonths = lastActual.month;
	const baselinePayoffMonths = lastBaseline.month;

	return {
		points: actual.points,
		baselinePoints: baseline.points,
		blockSummaries: actual.blockSummaries,
		loanPrincipal,
		originalTermMonths,
		actualPayoffMonths,
		baselinePayoffMonths,
		monthsSaved: Math.max(0, baselinePayoffMonths - actualPayoffMonths),
		totalPaid: lastActual.cumulativeTotalPaid,
		baselineTotalPaid: lastBaseline.cumulativeTotalPaid,
		totalInterest: lastActual.cumulativeInterestPaid,
		baselineTotalInterest: lastBaseline.cumulativeInterestPaid,
		interestSaved: Math.max(0, lastBaseline.cumulativeInterestPaid - lastActual.cumulativeInterestPaid),
		startingMonthlyPayment: actual.points[1]?.basePayment ?? 0,
		finalBreakEvenPrice: lastActual.breakEvenPrice
	};
}

export function createDefaultInputs(): MortgageInputs {
	return {
		propertyPrice: 400000,
		initialDeposit: 40000,
		termYears: 30,
		cancellationFee: 2000,
		currency: 'EUR'
	};
}

export function createDefaultBlocks(): RateBlock[] {
	return [
		{
			id: 'block-1',
			type: 'fixed',
			durationValue: 4,
			durationUnit: 'years',
			annualRate: 3.6,
			monthlyOverpayment: 0,
			lumpSum: 0,
			annualCapPercent: 10
		},
		{
			id: 'block-2',
			type: 'flex',
			durationValue: 1,
			durationUnit: 'months',
			annualRate: 4.5,
			monthlyOverpayment: 0,
			lumpSum: 25000,
			annualCapPercent: 10
		},
		{
			id: 'block-3',
			type: 'fixed',
			durationValue: 5,
			durationUnit: 'years',
			annualRate: 3.4,
			monthlyOverpayment: 200,
			lumpSum: 0,
			annualCapPercent: 10
		},
		{
			id: 'block-4',
			type: 'flex',
			durationValue: 5,
			durationUnit: 'years',
			annualRate: 4.5,
			monthlyOverpayment: 0,
			lumpSum: 0,
			annualCapPercent: 10
		}
	];
}

export interface AutoScheduleConfig {
	fixedYears: number;
	fixedRate: number;
	fixedCapPercent: number;
	flexRate: number;
	extraMonthlyBudget: number;
	recurringLumpSum: number;
	lumpSumEveryYears: number;
}

export function createDefaultAutoScheduleConfig(): AutoScheduleConfig {
	return {
		fixedYears: 4,
		fixedRate: 3.6,
		fixedCapPercent: 10,
		flexRate: 4.5,
		extraMonthlyBudget: 500,
		recurringLumpSum: 10000,
		lumpSumEveryYears: 4
	};
}

/**
 * Generates an optimal sequence of Fixed + 1-month Flex bridge blocks until payoff.
 * Applies as much monthly extra as safely fits under the fixed-term annual cap,
 * banking any monthly overflow plus recurring lump sums into the next 1-month Flex bridge.
 */
export function generateAutoSchedule(
	inputs: MortgageInputs,
	config: AutoScheduleConfig
): RateBlock[] {
	const propertyPrice = Math.max(0, Number(inputs.propertyPrice) || 0);
	const initialDeposit = Math.min(propertyPrice, Math.max(0, Number(inputs.initialDeposit) || 0));
	const termMonths = Math.max(1, Math.round((Number(inputs.termYears) || 1) * 12));
	const loanPrincipal = Math.max(0, propertyPrice - initialDeposit);

	const fixedYears = Math.max(1, Math.min(20, Math.round(Number(config.fixedYears) || 4)));
	const fixedMonths = fixedYears * 12;
	const fixedRate = Math.max(0, Number(config.fixedRate) || 0);
	const fixedCapPercent = Math.max(0, Number(config.fixedCapPercent) || 0);
	const flexRate = Math.max(0, Number(config.flexRate) || 0);
	const extraMonthly = Math.max(0, Number(config.extraMonthlyBudget) || 0);
	const recurringLump = Math.max(0, Number(config.recurringLumpSum) || 0);
	const lumpIntervalMonths = Math.max(1, Math.round((Number(config.lumpSumEveryYears) || fixedYears) * 12));

	if (loanPrincipal <= 0) {
		return [
			{
				id: 'auto-1',
				type: 'fixed',
				durationValue: fixedYears,
				durationUnit: 'years',
				annualRate: fixedRate,
				monthlyOverpayment: 0,
				lumpSum: 0,
				annualCapPercent: fixedCapPercent
			}
		];
	}

	const blocks: RateBlock[] = [];
	let remainingBalance = loanPrincipal;
	let scheduledBalance = loanPrincipal;
	let currentMonth = 0;
	let warChest = 0;
	let lumpPayoutsCollected = 0;
	let idCounter = 1;

	const maxCycles = 25;

	for (let cycle = 0; cycle < maxCycles && remainingBalance > 0.01; cycle++) {
		// 1. Fixed Block
		const remainingScheduledMonths = Math.max(1, termMonths - currentMonth);
		const basisBalance = scheduledBalance > 0.01 ? scheduledBalance : remainingBalance;
		const fixedBasePayment = calcMonthlyPayment(basisBalance, fixedRate, remainingScheduledMonths);

		// Choose a monthly overpayment that stays within the annual cap across all years of this fixed block
		let blockMonthlyExtra = extraMonthly;
		if (fixedCapPercent <= 0) {
			blockMonthlyExtra = 0;
		} else if (extraMonthly > 0) {
			// Simulate the block quickly to find the lowest year-start balance and clamp to cap
			const monthlyRate = fixedRate / 100 / 12;
			let simBal = remainingBalance;
			let lowestYearStartBal = remainingBalance;
			for (let m = 0; m < fixedMonths && simBal > 0.01; m++) {
				if (m % 12 === 0 && simBal < lowestYearStartBal) {
					lowestYearStartBal = simBal;
				}
				const interest = simBal * monthlyRate;
				const basePrinc = Math.max(0, Math.min(simBal, fixedBasePayment - interest));
				const capMonthlyAtStart = (lowestYearStartBal * (fixedCapPercent / 100)) / 12;
				const stepExtra = Math.min(extraMonthly, capMonthlyAtStart);
				simBal = Math.max(0, simBal - basePrinc - stepExtra);
			}
			const safeMonthly = Math.floor(((lowestYearStartBal * (fixedCapPercent / 100)) / 12) / 10) * 10;
			blockMonthlyExtra = Math.max(0, Math.min(extraMonthly, safeMonthly));
		}

		blocks.push({
			id: `auto-${idCounter++}`,
			type: 'fixed',
			durationValue: fixedYears,
			durationUnit: 'years',
			annualRate: fixedRate,
			monthlyOverpayment: blockMonthlyExtra,
			lumpSum: 0,
			annualCapPercent: fixedCapPercent
		});

		// Advance simulation through this fixed block
		const fixedMonthlyRate = fixedRate / 100 / 12;
		const monthlyOverflow = Math.max(0, extraMonthly - blockMonthlyExtra);

		for (let m = 0; m < fixedMonths && remainingBalance > 0.01; m++) {
			currentMonth += 1;

			if (scheduledBalance > 0.01) {
				const schedInt = scheduledBalance * fixedMonthlyRate;
				const schedPrinc = Math.max(0, fixedBasePayment - schedInt);
				scheduledBalance = Math.max(0, scheduledBalance - schedPrinc);
			}

			const interest = remainingBalance * fixedMonthlyRate;
			const effBase = Math.min(remainingBalance + interest, Math.max(fixedBasePayment, interest));
			const basePrinc = Math.max(0, effBase - interest);
			const afterBase = Math.max(0, remainingBalance - basePrinc);
			const actualExtra = Math.min(afterBase, blockMonthlyExtra);
			remainingBalance = Math.max(0, afterBase - actualExtra);

			warChest += monthlyOverflow;

			if (recurringLump > 0) {
				const expectedPayouts = Math.floor(currentMonth / lumpIntervalMonths);
				if (expectedPayouts > lumpPayoutsCollected) {
					warChest += (expectedPayouts - lumpPayoutsCollected) * recurringLump;
					lumpPayoutsCollected = expectedPayouts;
				}
			}
		}

		if (remainingBalance <= 0.01) break;

		// 2. 1-month Flex bridge if we have accumulated lump-sum funds (or overflow) to dump
		const dumpAmount = Math.round(warChest);
		if (dumpAmount > 0) {
			const flexRemSched = Math.max(1, termMonths - currentMonth);
			const flexBasis = scheduledBalance > 0.01 ? scheduledBalance : remainingBalance;
			const flexBasePayment = calcMonthlyPayment(flexBasis, flexRate, flexRemSched);

			const cappedLump = Math.min(Math.ceil(remainingBalance), dumpAmount);

			blocks.push({
				id: `auto-${idCounter++}`,
				type: 'flex',
				durationValue: 1,
				durationUnit: 'months',
				annualRate: flexRate,
				monthlyOverpayment: extraMonthly,
				lumpSum: cappedLump,
				annualCapPercent: fixedCapPercent
			});

			currentMonth += 1;
			const flexMonthlyRate = flexRate / 100 / 12;
			if (scheduledBalance > 0.01) {
				const schedInt = scheduledBalance * flexMonthlyRate;
				const schedPrinc = Math.max(0, flexBasePayment - schedInt);
				scheduledBalance = Math.max(0, scheduledBalance - schedPrinc);
			}

			const interest = remainingBalance * flexMonthlyRate;
			const effBase = Math.min(remainingBalance + interest, Math.max(flexBasePayment, interest));
			const basePrinc = Math.max(0, effBase - interest);
			const afterBase = Math.max(0, remainingBalance - basePrinc);
			const actualExtra = Math.min(afterBase, extraMonthly + cappedLump);
			remainingBalance = Math.max(0, afterBase - actualExtra);

			warChest = 0;
		}
	}

	return blocks;
}

export interface InvestCompareConfig {
	expectedReturnPercent: number;
	taxRatePercent: number;
	propertyAppreciationPercent: number;
	initialRent: number;
	rentInflationPercent: number;
}

export type StrategyId = 'overpay' | 'invest' | 'rent';

export interface ComparePoint {
	month: number;
	monthlyBudget: number;
	monthlyRent: number;
	propertyValue: number;
	overpayNetWorth: number;
	overpayPortfolioAfterTax: number;
	overpayDebt: number;
	investNetWorth: number;
	investPortfolioAfterTax: number;
	investDebt: number;
	rentNetWorth: number;
	rentPortfolioAfterTax: number;
}

export interface ComparisonResult {
	points: ComparePoint[];
	finalOverpayNetWorth: number;
	finalInvestNetWorth: number;
	finalRentNetWorth: number;
	winner: StrategyId;
	runnerUpMargin: number;
	investKillSwitchMonth: number | null;
	breakEvenGrossReturnPercent: number;
	finalMonthlyRent: number;
	totalCashCommitted: number;
}

export function createDefaultCompareConfig(): InvestCompareConfig {
	return {
		expectedReturnPercent: 7.0,
		taxRatePercent: 33,
		propertyAppreciationPercent: 3.0,
		initialRent: 2000,
		rentInflationPercent: 2.5
	};
}

function afterTaxValue(balance: number, costBasis: number, taxRate: number): number {
	const gain = Math.max(0, balance - costBasis);
	return balance - gain * taxRate;
}

/**
 * Apples-to-apples 3-strategy comparison over the full mortgage horizon:
 * - Strategy A (Overpay): executes the user's rate block schedule, then invests freed-up budget after early payoff.
 * - Strategy B (Min + Invest): pays baseline minimum mortgage and invests all leftover budget & lump sums.
 * - Strategy C (Rent + Invest): invests the initial deposit at month 0, pays inflation-indexed rent, and invests leftovers.
 * Every strategy commits the exact same total cash budget each month.
 */
export function simulateInvestmentComparison(
	inputs: MortgageInputs,
	simulation: SimulationResult,
	config: InvestCompareConfig
): ComparisonResult {
	const propertyPrice = Math.max(0, Number(inputs.propertyPrice) || 0);
	const initialDeposit = Math.min(propertyPrice, Math.max(0, Number(inputs.initialDeposit) || 0));
	const horizonMonths = Math.max(1, simulation.baselinePayoffMonths, simulation.originalTermMonths);

	const annualReturn = Math.max(-50, Number(config.expectedReturnPercent) || 0) / 100;
	const monthlyReturn = Math.pow(1 + annualReturn, 1 / 12) - 1;
	const taxRate = Math.min(1, Math.max(0, (Number(config.taxRatePercent) || 0) / 100));
	const propAppreciation = Math.max(-20, Number(config.propertyAppreciationPercent) || 0) / 100;
	const baseRent = Math.max(0, Number(config.initialRent) || 0);
	const rentInflation = Math.max(0, Number(config.rentInflationPercent) || 0) / 100;

	let portA = 0;
	let basisA = 0;
	let portB = 0;
	let basisB = 0;
	let portC = initialDeposit;
	let basisC = initialDeposit;

	let totalCashCommitted = initialDeposit;
	let investKillSwitchMonth: number | null = null;

	const points: ComparePoint[] = [
		{
			month: 0,
			monthlyBudget: initialDeposit,
			monthlyRent: baseRent,
			propertyValue: propertyPrice,
			overpayNetWorth: initialDeposit,
			overpayPortfolioAfterTax: 0,
			overpayDebt: simulation.loanPrincipal,
			investNetWorth: initialDeposit,
			investPortfolioAfterTax: 0,
			investDebt: simulation.loanPrincipal,
			rentNetWorth: initialDeposit,
			rentPortfolioAfterTax: initialDeposit
		}
	];

	let rateWeightedSum = 0;
	let rateWeightMonths = 0;

	for (let m = 1; m <= horizonMonths; m++) {
		const actualPt = simulation.points[m];
		const basePt = simulation.baselinePoints[m];

		const actualOutflow = actualPt ? actualPt.basePayment + actualPt.overpayment : 0;
		const baselineOutflow = basePt ? basePt.basePayment : 0;
		const actualDebt = actualPt ? actualPt.remainingBalance : 0;
		const baselineDebt = basePt ? basePt.remainingBalance : 0;

		if (actualPt) {
			rateWeightedSum += actualPt.annualRate;
			rateWeightMonths += 1;
		}

		// Rent steps up once per year (standard annual indexation)
		const yearIndex = Math.floor((m - 1) / 12);
		const currentRent = baseRent * Math.pow(1 + rentInflation, yearIndex);

		// Common monthly cash budget so all 3 strategies spend the exact same amount
		const monthlyBudget = Math.max(actualOutflow, baselineOutflow, currentRent);
		totalCashCommitted += monthlyBudget;

		// Strategy A (Overpay): invest anything not spent on mortgage (e.g. post-payoff or when rent > mortgage)
		const contribA = Math.max(0, monthlyBudget - actualOutflow);
		portA = portA * (1 + monthlyReturn) + contribA;
		basisA += contribA;

		// Strategy B (Min + Invest): pay baseline minimum mortgage, invest the difference
		const contribB = Math.max(0, monthlyBudget - baselineOutflow);
		portB = portB * (1 + monthlyReturn) + contribB;
		basisB += contribB;

		// Strategy C (Rent + Invest): pay rent, invest the leftover
		const contribC = Math.max(0, monthlyBudget - currentRent);
		portC = portC * (1 + monthlyReturn) + contribC;
		basisC += contribC;

		const netPortA = afterTaxValue(portA, basisA, taxRate);
		const netPortB = afterTaxValue(portB, basisB, taxRate);
		const netPortC = afterTaxValue(portC, basisC, taxRate);

		if (investKillSwitchMonth === null && baselineDebt > 0 && netPortB >= baselineDebt) {
			investKillSwitchMonth = m;
		}

		const propertyValue = propertyPrice * Math.pow(1 + propAppreciation, m / 12);

		points.push({
			month: m,
			monthlyBudget,
			monthlyRent: currentRent,
			propertyValue,
			overpayNetWorth: propertyValue - actualDebt + netPortA,
			overpayPortfolioAfterTax: netPortA,
			overpayDebt: actualDebt,
			investNetWorth: propertyValue - baselineDebt + netPortB,
			investPortfolioAfterTax: netPortB,
			investDebt: baselineDebt,
			rentNetWorth: netPortC,
			rentPortfolioAfterTax: netPortC
		});
	}

	const last = points[points.length - 1];
	const ranked: { id: StrategyId; val: number }[] = [
		{ id: 'overpay', val: last.overpayNetWorth },
		{ id: 'invest', val: last.investNetWorth },
		{ id: 'rent', val: last.rentNetWorth }
	];
	ranked.sort((a, b) => b.val - a.val);

	const avgMortgageRate = rateWeightMonths > 0 ? rateWeightedSum / rateWeightMonths : 3.6;
	const breakEvenGrossReturnPercent =
		taxRate < 0.99 ? avgMortgageRate / (1 - taxRate) : avgMortgageRate;

	return {
		points,
		finalOverpayNetWorth: last.overpayNetWorth,
		finalInvestNetWorth: last.investNetWorth,
		finalRentNetWorth: last.rentNetWorth,
		winner: ranked[0].id,
		runnerUpMargin: ranked[0].val - ranked[1].val,
		investKillSwitchMonth,
		breakEvenGrossReturnPercent,
		finalMonthlyRent: last.monthlyRent,
		totalCashCommitted
	};
}

export function formatMoney(value: number, currency: CurrencyCode, compact = false): string {
	const symbol = CURRENCY_SYMBOLS[currency];
	if (!Number.isFinite(value)) return `${symbol}0`;
	if (compact) {
		const abs = Math.abs(value);
		const sign = value < 0 ? '-' : '';
		if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
		if (abs >= 1_000) return `${sign}${symbol}${Math.round(abs / 1_000)}k`;
		return `${sign}${symbol}${Math.round(abs)}`;
	}
	return `${value < 0 ? '-' : ''}${symbol}${Math.round(Math.abs(value)).toLocaleString('en-IE')}`;
}

export function formatMonths(totalMonths: number): string {
	const m = Math.max(0, Math.round(totalMonths));
	const years = Math.floor(m / 12);
	const rem = m % 12;
	if (years === 0) return `${rem}m`;
	if (rem === 0) return `${years}y`;
	return `${years}y ${rem}m`;
}

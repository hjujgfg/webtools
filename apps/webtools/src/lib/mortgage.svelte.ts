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
			durationValue: 21,
			durationUnit: 'years',
			annualRate: 4.5,
			monthlyOverpayment: 0,
			lumpSum: 0,
			annualCapPercent: 10
		}
	];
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

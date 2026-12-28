import { describe, it, expect } from 'vitest';
import {
	calcMonthlyPayment,
	createDefaultAutoScheduleConfig,
	createDefaultBlocks,
	createDefaultCompareConfig,
	createDefaultInputs,
	generateAutoSchedule,
	simulateInvestmentComparison,
	simulateMortgage,
	type MortgageInputs,
	type RateBlock
} from './mortgage.svelte';

describe('mortgage simulation engine', () => {
	it('computes standard 30y fixed monthly payment accurately', () => {
		// €360,000 at 3.6% for 360 months ≈ €1,636.72
		const pmt = calcMonthlyPayment(360000, 3.6, 360);
		expect(pmt).toBeCloseTo(1636.72, 1);
	});

	it('reduces total term and interest when lump-sum overpayment is made in flex block', () => {
		const inputs = createDefaultInputs();
		const blocks = createDefaultBlocks();
		const result = simulateMortgage(inputs, blocks);

		expect(result.loanPrincipal).toBe(360000);
		expect(result.actualPayoffMonths).toBeLessThan(result.baselinePayoffMonths);
		expect(result.monthsSaved).toBeGreaterThan(24);
		expect(result.interestSaved).toBeGreaterThan(20000);

		const last = result.points[result.points.length - 1];
		expect(last.remainingBalance).toBe(0);
		expect(last.cumulativePrincipalPaid).toBeCloseTo(inputs.propertyPrice, 0);
		expect(last.breakEvenPrice).toBeCloseTo(
			inputs.propertyPrice + last.cumulativeInterestPaid + inputs.cancellationFee,
			1
		);
	});

	it('flags fixed-block overpayment cap breach without crashing', () => {
		const inputs: MortgageInputs = {
			propertyPrice: 300000,
			initialDeposit: 30000,
			termYears: 25,
			cancellationFee: 1500,
			currency: 'EUR'
		};
		const blocks: RateBlock[] = [
			{
				id: 'fixed-over',
				type: 'fixed',
				durationValue: 3,
				durationUnit: 'years',
				annualRate: 3.5,
				monthlyOverpayment: 0,
				lumpSum: 50000, // > 10% of 270k (27k)
				annualCapPercent: 10
			}
		];

		const result = simulateMortgage(inputs, blocks);
		expect(result.blockSummaries[0].exceedsCap).toBe(true);
		expect(result.points[1].exceedsCap).toBe(true);
	});

	it('handles 0% interest rate cleanly', () => {
		const inputs: MortgageInputs = {
			propertyPrice: 120000,
			initialDeposit: 20000,
			termYears: 10,
			cancellationFee: 500,
			currency: 'EUR'
		};
		const blocks: RateBlock[] = [
			{
				id: 'zero',
				type: 'flex',
				durationValue: 10,
				durationUnit: 'years',
				annualRate: 0,
				monthlyOverpayment: 0,
				lumpSum: 0,
				annualCapPercent: 10
			}
		];
		const result = simulateMortgage(inputs, blocks);
		expect(result.actualPayoffMonths).toBe(120);
		expect(result.totalInterest).toBe(0);
		expect(result.finalBreakEvenPrice).toBe(120500);
	});

	it('generates alternating Fixed + 1-month Flex bridge blocks without breaching fixed caps', () => {
		const inputs = createDefaultInputs();
		const config = createDefaultAutoScheduleConfig();
		const generated = generateAutoSchedule(inputs, config);

		expect(generated.length).toBeGreaterThanOrEqual(4);
		expect(generated[0].type).toBe('fixed');
		expect(generated[1].type).toBe('flex');
		expect(generated[1].durationUnit).toBe('months');
		expect(generated[1].durationValue).toBe(1);
		expect(generated[1].lumpSum).toBe(10000);

		const sim = simulateMortgage(inputs, generated);
		expect(sim.monthsSaved).toBeGreaterThan(60);
		expect(sim.blockSummaries.every((b) => !b.exceedsCap)).toBe(true);
	});

	it('banks excess monthly budget above fixed cap into the next 1-month flex bridge', () => {
		const inputs = createDefaultInputs();
		const generated = generateAutoSchedule(inputs, {
			fixedYears: 3,
			fixedRate: 3.6,
			fixedCapPercent: 10,
			flexRate: 4.5,
			extraMonthlyBudget: 4000, // exceeds 10%/yr cap (~€3,000/mo on €360k)
			recurringLumpSum: 0,
			lumpSumEveryYears: 3
		});

		expect(generated[0].type).toBe('fixed');
		expect(generated[0].monthlyOverpayment).toBeLessThan(4000);
		expect(generated[1].type).toBe('flex');
		expect(generated[1].lumpSum).toBeGreaterThan(0);

		const sim = simulateMortgage(inputs, generated);
		expect(sim.blockSummaries.every((b) => !b.exceedsCap)).toBe(true);
	});

	it('shows Overpay beating Min+Invest when after-tax investment return is below mortgage rate', () => {
		const inputs = createDefaultInputs();
		const blocks = createDefaultBlocks();
		const sim = simulateMortgage(inputs, blocks);
		const cmp = simulateInvestmentComparison(inputs, sim, {
			...createDefaultCompareConfig(),
			expectedReturnPercent: 2.0,
			taxRatePercent: 33
		});

		expect(cmp.finalOverpayNetWorth).toBeGreaterThan(cmp.finalInvestNetWorth);
	});

	it('shows Min+Invest beating Overpay at high investment returns and tracks rent inflation', () => {
		const inputs = createDefaultInputs();
		const blocks = createDefaultBlocks();
		const sim = simulateMortgage(inputs, blocks);
		const cmp = simulateInvestmentComparison(inputs, sim, {
			expectedReturnPercent: 10.0,
			taxRatePercent: 20,
			propertyAppreciationPercent: 3.0,
			initialRent: 2000,
			rentInflationPercent: 3.0
		});

		expect(cmp.finalInvestNetWorth).toBeGreaterThan(cmp.finalOverpayNetWorth);
		expect(cmp.investKillSwitchMonth).not.toBeNull();
		// Rent should step up annually over 30 years
		expect(cmp.finalMonthlyRent).toBeGreaterThan(2000 * Math.pow(1.03, 28));
		expect(cmp.points[0].rentNetWorth).toBe(inputs.initialDeposit);
	});
});

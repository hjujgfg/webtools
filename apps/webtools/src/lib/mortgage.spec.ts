import { describe, it, expect } from 'vitest';
import {
	calcMonthlyPayment,
	createDefaultBlocks,
	createDefaultInputs,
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
});

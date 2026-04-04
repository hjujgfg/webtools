export type TimerState = 'idle' | 'running' | 'paused';

class Timer {
	private _inputMinutes = $state(25);
	timeLeft = $state(1500);
	topic = $state('');
	currentState = $state<TimerState>('idle');
	private timerInterval: ReturnType<typeof setInterval> | undefined;

	get inputMinutes() {
		return this._inputMinutes;
	}

	set inputMinutes(val: number) {
		this._inputMinutes = val;
		if (this.currentState === 'idle') {
			this.timeLeft = val * 60;
		}
	}

	isLocked = $derived(this.currentState !== 'idle');
	isOvertime = $derived(this.timeLeft < 0);
	absTime = $derived(Math.abs(this.timeLeft));
	minutes = $derived(
		Math.floor(this.absTime / 60)
			.toString()
			.padStart(2, '0')
	);
	seconds = $derived((this.absTime % 60).toString().padStart(2, '0'));
	progress = $derived(this.currentState === 'idle' ? 0 : (this.absTime / (this.inputMinutes * 60)) * 100);

	toggleTimer() {
		if (this.currentState === 'idle' || this.currentState === 'paused') {
			this.currentState = 'running';
			this.timerInterval = setInterval(() => {
				this.timeLeft--;
			}, 1000);
		} else if (this.currentState === 'running') {
			this.currentState = 'paused';
			if (this.timerInterval) {
				clearInterval(this.timerInterval);
				this.timerInterval = undefined;
			}
		}
	}

	resetTimer() {
		if (this.timerInterval) {
			clearInterval(this.timerInterval);
			this.timerInterval = undefined;
		}
		this.currentState = 'idle';
		this.timeLeft = this.inputMinutes * 60;
	}
}

export const timer = new Timer();

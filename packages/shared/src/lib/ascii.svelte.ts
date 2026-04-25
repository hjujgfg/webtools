export const ASCII_CHARS = '@#S%?*+;:,.. ';

export interface AnimationParams {
	x: number;
	y: number;
	width: number;
	height: number;
	frame: number;
	brightness: number;
}

export interface AsciiAnimation {
	getOffset(params: AnimationParams): number;
}

export class RippleAnimation implements AsciiAnimation {
	speed = 0.7;
	width = 35;
	intensity = 3;
	pauseBetweenRipples = 60; // frames

	getOffset({ x, y, width, height, frame }: AnimationParams): number {
		const centerX = width / 2;
		const centerY = height / 2;
		const dx = x - centerX;
		const dy = y - centerY;
		const distance = Math.sqrt(dx * dx + dy * dy);

		// Dynamically calculate frequency based on max distance to corners
		const maxDistance = Math.sqrt(centerX * centerX + centerY * centerY);
		const framesNeededToClear = Math.ceil((maxDistance + this.width * 2) / this.speed);
		const rippleFrequency = framesNeededToClear + this.pauseBetweenRipples;

		const phase = (frame % rippleFrequency) * this.speed - this.width;
		const rippleDist = Math.abs(distance - phase);
		
		if (rippleDist < this.width) {
			const intensity = Math.cos((rippleDist / this.width) * Math.PI);
			return Math.round(intensity * this.intensity);
		}
		return 0;
	}
}

export class GlitchAnimation implements AsciiAnimation {
	private glitches: { x: number; y: number; w: number; h: number; offset: number; duration: number }[] = [];
	private lastUpdateFrame = -1;

	getOffset({ x, y, width, height, frame }: AnimationParams): number {
		if (frame !== this.lastUpdateFrame) {
			this.update(width, height);
			this.lastUpdateFrame = frame;
		}

		for (const g of this.glitches) {
			if (x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h) {
				return g.offset;
			}
		}
		return 0;
	}

	private update(width: number, height: number) {
		// Degrade existing glitches
		for (let i = this.glitches.length - 1; i >= 0; i--) {
			this.glitches[i].duration--;
			if (this.glitches[i].duration <= 0) {
				this.glitches.splice(i, 1);
			} else if (Math.random() < 0.3) {
				// Randomly jitter the offset during the glitch
				this.glitches[i].offset = Math.floor(Math.random() * 7) - 3;
			}
		}

		// Randomly spawn new glitches
		if (Math.random() < 0.05) {
			const w = Math.floor(Math.random() * (width / 3)) + 10;
			const h = Math.floor(Math.random() * (height / 10)) + 2;
			this.glitches.push({
				x: Math.floor(Math.random() * (width - w)),
				y: Math.floor(Math.random() * (height - h)),
				w,
				h,
				offset: Math.floor(Math.random() * 7) - 3,
				duration: Math.floor(Math.random() * 15) + 5
			});
		}
	}
}

class AsciiGenerator {
	image = $state<HTMLImageElement | null>(null);
	width = $state(100);
	height = $state(50);
	frame = $state(0);
	asciiString = $state('');
	animations = $state<AsciiAnimation[]>([new GlitchAnimation()]);

	private charWidth = 6;
	private charHeight = 14;
	private canvas: HTMLCanvasElement | null = null;
	private ctx: CanvasRenderingContext2D | null = null;
	private animationId: number | null = null;

	init() {
		if (typeof document !== 'undefined') {
			this.canvas = document.createElement('canvas');
			this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
			
			if (this.ctx) {
				// Measure actual character width for the mono font
				this.ctx.font = '10px "JetBrains Mono Variable", monospace';
				this.charWidth = this.ctx.measureText('M').width;
			}
		}
	}

	setImage(img: HTMLImageElement) {
		this.image = img;
		this.updateSize();
	}

	updateSize() {
		if (!this.image) return;
		
		// Recalculate how many characters fit the screen
		this.width = Math.ceil(window.innerWidth / this.charWidth);
		this.height = Math.ceil(window.innerHeight / this.charHeight);
		this.generate();
	}

	startAnimation() {
		const loop = () => {
			this.frame += 1;
			this.generate();
			this.animationId = requestAnimationFrame(loop);
		};
		this.animationId = requestAnimationFrame(loop);
	}

	stopAnimation() {
		if (this.animationId) {
			cancelAnimationFrame(this.animationId);
			this.animationId = null;
		}
		this.frame = 0;
	}

	generate(isStatic = false) {
		if (!this.image || !this.canvas || !this.ctx) return;

		this.canvas.width = this.width;
		this.canvas.height = this.height;

		// "Cover" logic: Calculate source rectangle to fill screen without distortion
		const screenRatio = window.innerWidth / window.innerHeight;
		const imageRatio = this.image.width / this.image.height;

		let sX, sY, sW, sH;
		if (imageRatio > screenRatio) {
			// Image is wider than screen -> crop sides
			sH = this.image.height;
			sW = sH * screenRatio;
			sX = (this.image.width - sW) / 2;
			sY = 0;
		} else {
			// Image is taller than screen -> crop top/bottom
			sW = this.image.width;
			sH = sW / screenRatio;
			sX = 0;
			sY = (this.image.height - sH) / 2;
		}

		this.ctx.drawImage(this.image, sX, sY, sW, sH, 0, 0, this.width, this.height);
		const imageData = this.ctx.getImageData(0, 0, this.width, this.height);
		const pixels = imageData.data;

		let result = '';
		const charCount = ASCII_CHARS.length;

		for (let y = 0; y < this.height; y++) {
			for (let x = 0; x < this.width; x++) {
				const i = (y * this.width + x) * 4;
				const r = pixels[i];
				const g = pixels[i + 1];
				const b = pixels[i + 2];
				
				const brightness = (0.2126 * r + 0.7152 * g + 0.0722 * b);
				let charIndex = Math.floor((brightness / 255) * (charCount - 1));
				
				if (!isStatic) {
					let totalOffset = 0;
					for (const animation of this.animations) {
						totalOffset += animation.getOffset({
							x, y, 
							width: this.width, 
							height: this.height, 
							frame: this.frame, 
							brightness
						});
					}
					charIndex = (charIndex + totalOffset + charCount) % charCount;
				}

				result += ASCII_CHARS[charIndex];
			}
			result += '\n';
		}
		this.asciiString = result;
	}
}

export const asciiGenerator = new AsciiGenerator();

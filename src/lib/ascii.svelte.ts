export const ASCII_CHARS = '@#S%?*+;:,.. ';

class AsciiGenerator {
	image = $state<HTMLImageElement | null>(null);
	width = $state(100);
	height = $state(50);
	frame = $state(0);
	asciiString = $state('');
	
	private canvas: HTMLCanvasElement | null = null;
	private ctx: CanvasRenderingContext2D | null = null;
    private animationId: number | null = null;

	init() {
		if (typeof document !== 'undefined') {
			this.canvas = document.createElement('canvas');
			this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
		}
	}

	setImage(img: HTMLImageElement) {
		this.image = img;
		this.updateSize();
	}

	updateSize() {
		if (!this.image) return;
		
		// Calculate size based on window dimensions to fill the screen
		const charWidth = 8; // Approx width of a character in pixels
		const charHeight = 14; // Approx height of a character in pixels
		
		const targetWidth = Math.floor(window.innerWidth / charWidth);
		const targetHeight = Math.floor(window.innerHeight / charHeight);
		
		this.width = targetWidth;
		this.height = targetHeight;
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
	}

	generate(isStatic = false) {
		if (!this.image || !this.canvas || !this.ctx) return;

		this.canvas.width = this.width;
		this.canvas.height = this.height;

		this.ctx.drawImage(this.image, 0, 0, this.width, this.height);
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
				
				// Grayscale brightness (Luminance formula)
				const brightness = (0.2126 * r + 0.7152 * g + 0.0722 * b);
				
				// Base character index from brightness
				let charIndex = Math.floor((brightness / 255) * (charCount - 1));
				
				if (!isStatic) {
					// Periodic Ripple Effect
					const centerX = this.width / 2;
					const centerY = this.height / 2;
					const dx = x - centerX;
					const dy = y - centerY;
					const distance = Math.sqrt(dx * dx + dy * dy);
					
					const rippleSpeed = 0.7;
					const rippleFrequency = 300; // Reset every 300 frames (~5s)
					const phase = (this.frame % rippleFrequency) * rippleSpeed;
					
					const rippleWidth = 35;
					const rippleDist = Math.abs(distance - phase);
					const rippleIntensity = rippleDist < rippleWidth ? Math.cos((rippleDist / rippleWidth) * Math.PI) : 0;
					
					charIndex = (charIndex + Math.round(rippleIntensity * 3) + charCount) % charCount;
				}

				result += ASCII_CHARS[charIndex];
			}
			result += '\n';
		}
		this.asciiString = result;
	}
}

export const asciiGenerator = new AsciiGenerator();

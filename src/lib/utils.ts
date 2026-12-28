import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { MAX_NUMBER } from "./constants.ts";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function getLetterForNumber(num: number) {
	if (num >= 1 && num <= 15) return "B";
	if (num >= 16 && num <= 30) return "I";
	if (num >= 31 && num <= 45) return "N";
	if (num >= 46 && num <= 60) return "G";
	if (num >= 61 && num <= MAX_NUMBER) return "O";
	return "";
}

export function sleep(ms: number = 500) {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

const SPEECH_TIMEOUT = 5000;

export function speakNumber(n: number): Promise<void> {
	return new Promise((resolve) => {
		if (!("speechSynthesis" in window)) {
			resolve();
			return;
		}

		// Some browsers (notably Chrome) occasionally never fire onend/onerror,
		// so always resolve after a timeout to avoid blocking the game.
		let settled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const finish = () => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			resolve();
		};
		timer = setTimeout(finish, SPEECH_TIMEOUT);

		const synth = window.speechSynthesis;
		synth.cancel();

		const letter = getLetterForNumber(n);
		if (letter) {
			const u1 = new SpeechSynthesisUtterance(letter);
			u1.lang = "pt-BR";
			synth.speak(u1);
		}
		const u2 = new SpeechSynthesisUtterance(`${n}`);
		u2.lang = "pt-BR";
		u2.onend = finish;
		u2.onerror = finish;
		synth.speak(u2);
	});
}

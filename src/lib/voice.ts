import { speakNumber } from "./utils";

// Longer than any clip, including a slow download.
const CLIP_TIMEOUT = 6000;

// One reused element: Safari only allows delayed playback on an element loaded during a user gesture.
let audio: HTMLAudioElement | undefined;
let preparedNumber: number | undefined;
let cancelCurrent: (() => void) | undefined;

/** Starts loading the clip for a number. Call it from the click or key press that starts the draw. */
export function prepareNumber(n: number) {
	audio ??= new Audio();
	audio.src = `voice/${n}.mp3`;
	audio.load();
	preparedNumber = n;
}

function playClip(n: number): Promise<"done" | "failed" | "cancelled"> {
	if (!audio || preparedNumber !== n || audio.error) prepareNumber(n);
	const clip = audio!;

	return new Promise((resolve) => {
		const finish = (result: "done" | "failed" | "cancelled") => {
			clearTimeout(timer);
			clip.onended = null;
			clip.onerror = null;
			cancelCurrent = undefined;
			clip.pause();
			resolve(result);
		};
		const timer = setTimeout(() => finish("failed"), CLIP_TIMEOUT);
		cancelCurrent = () => finish("cancelled");
		clip.onended = () => finish("done");
		clip.onerror = () => finish("failed");
		clip.play().catch(() => finish("failed"));
	});
}

/** Plays the recorded number, or uses the browser's own voice if the clip can't be played. */
export async function announceNumber(n: number) {
	const result = await playClip(n);
	if (result === "failed") await speakNumber(n);
}

export function stopAnnouncement() {
	cancelCurrent?.();
}

import { AnimatePresence } from "motion/react";
import {
	type Dispatch,
	lazy,
	memo,
	type SetStateAction,
	Suspense,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { BALL_ENTER_DURATION, BALL_EXIT_DURATION, SPIN_ANIMATION_DURATION } from "@/lib/constants";
import { getLetterForNumber, sleep } from "@/lib/utils";
import { announceNumber, prepareNumber, stopAnnouncement } from "@/lib/voice";
import { BingoBall } from "./BingoBall";
import type { CagePhase } from "./BingoCageScene";
import { ErrorBoundary } from "./ErrorBoundary";

const BingoCageScene = lazy(() => import("./BingoCageScene"));

type BingoSpin = {
	spinning: boolean;
	number: number;
	setSpinning: Dispatch<SetStateAction<boolean>>;
	updateDrawnList: (number: number) => void;
};

function BingoCage({ spinning, setSpinning, number, updateDrawnList }: BingoSpin) {
	const audioRef = useRef<HTMLAudioElement>(null);
	const [drawPhase, setDrawPhase] = useState<CagePhase>("spinning");
	const [sceneReady, setSceneReady] = useState(false);
	const handleSceneReady = useCallback(() => setSceneReady(true), []);
	const handleSceneError = useCallback(() => setSceneReady(false), []);

	const phase = spinning ? drawPhase : "idle";

	// Timers, not the 3D scene, drive the draw: it must finish even if the scene never loads.
	useEffect(() => {
		if (!spinning) return;
		const audio = audioRef.current;
		let cancelled = false;

		async function draw() {
			prepareNumber(number);
			if (audio) {
				audio.currentTime = 0;
				audio.play().catch(() => {
					// Playback can be blocked; the draw still proceeds without sound.
				});
			}
			await sleep(SPIN_ANIMATION_DURATION);
			if (cancelled) return;

			audio?.pause();
			updateDrawnList(number);
			setDrawPhase("reveal");
			await sleep(BALL_ENTER_DURATION);
			if (cancelled) return;

			await announceNumber(number);
			if (cancelled) return;

			setDrawPhase("exit");
			await sleep(BALL_EXIT_DURATION);
			if (cancelled) return;

			setSpinning(false);
		}
		draw();

		return () => {
			cancelled = true;
			stopAnnouncement();
			audio?.pause();
			setDrawPhase("spinning");
		};
	}, [spinning, number, setSpinning, updateDrawnList]);

	return (
		<div className="relative w-full h-72">
			{/* biome-ignore lint/a11y/useMediaCaption: sound effect without speech */}
			<audio ref={audioRef} src="bingo-cage.m4a" loop preload="auto" />
			<ErrorBoundary onError={handleSceneError}>
				<Suspense fallback={null}>
					<BingoCageScene phase={phase} number={number} onReady={handleSceneReady} />
				</Suspense>
			</ErrorBoundary>
			<AnimatePresence>
				{!sceneReady && phase === "reveal" && <BingoBall number={number} />}
			</AnimatePresence>
			<span className="sr-only" aria-live="polite">
				{phase === "reveal" && `${getLetterForNumber(number)} ${number}`}
			</span>
		</div>
	);
}

export default memo(BingoCage);

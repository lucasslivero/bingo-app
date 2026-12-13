import { AnimatePresence } from "motion/react";
import { type Dispatch, memo, type SetStateAction, useEffect, useRef, useState } from "react";
import { VIDEO_ANIMATION_DURATION } from "@/lib/constants";
import { cn, speakNumber } from "@/lib/utils";
import { BingoBall } from "./BingoBall";

type BingoSpin = {
	spinning: boolean;
	number: number;
	setSpinning: Dispatch<SetStateAction<boolean>>;
	updateDrawnList: (number: number) => void;
};

function BingoCage({ spinning, setSpinning, number, updateDrawnList }: BingoSpin) {
	const videoRef = useRef<HTMLVideoElement>(null);
	const [showBall, setShowBall] = useState(false);

	async function handleBallAnimationEnd(isExit: boolean) {
		if (isExit) {
			setSpinning(false);
		} else {
			await speakNumber(number);
			setShowBall(false);
		}
	}

	useEffect(() => {
		const video = videoRef.current;
		if (!video) return;

		video.currentTime = 0;
		if (!spinning) {
			video.pause();
			return;
		}

		video.play().catch(() => {
			// Autoplay can be blocked; the draw still proceeds without the video.
		});
		const timer = setTimeout(() => {
			setShowBall(true);
			updateDrawnList(number);
			videoRef.current?.pause();
		}, VIDEO_ANIMATION_DURATION);

		return () => clearTimeout(timer);
	}, [spinning, number, updateDrawnList]);

	return (
		<div className="relative w-full h-48">
			<video
				ref={videoRef}
				src="bingo-cage.mp4"
				loop
				muted={showBall}
				playsInline
				className={cn(
					"w-full h-full object-contain transition-opacity duration-500 opacity-100 rounded-4xl",
					showBall && "opacity-30",
				)}
			/>
			<AnimatePresence>
				{showBall && <BingoBall endAnimation={handleBallAnimationEnd} number={number} />}
			</AnimatePresence>
		</div>
	);
}

export default memo(BingoCage);

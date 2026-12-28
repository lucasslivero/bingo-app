import { motion } from "motion/react";
import { BALL_ENTER_DURATION, BALL_EXIT_DURATION } from "@/lib/constants";
import { getLetterForNumber } from "@/lib/utils";

type BingoBall = {
	number: number;
};

/** Flat stand-in for the 3D ball, used when the 3D scene is loading or unavailable. */
export function BingoBall({ number }: BingoBall) {
	const letter = getLetterForNumber(number);

	return (
		<motion.div
			initial={{ opacity: 0, scale: 0 }}
			animate={{ opacity: 1, scale: 1 }}
			transition={{ duration: BALL_ENTER_DURATION / 1000, ease: "easeInOut" }}
			exit={{ opacity: 0, scale: 0, transition: { duration: BALL_EXIT_DURATION / 1000 } }}
			className="inset-0 pointer-events-none items-center justify-center z-50 absolute flex"
		>
			<div className="w-60 relative text-center flex justify-center">
				<img className="relative w-full" src="bingo-ball.png" alt="bingo ball number" />
				<div className="h-full w-full flex flex-col text-8xl font-bold text-gray-800 z-10 drop-shadow-lg absolute justify-center items-center px-[30px]">
					<span className="text-6xl">{letter}</span>
					{number}
				</div>
			</div>
		</motion.div>
	);
}

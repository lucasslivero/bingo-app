import { CanvasTexture, SRGBColorSpace } from "three";
import { getLetterForNumber } from "./utils";

const WIDTH = 1024;
const HEIGHT = 512;

/** Equirectangular ball texture with the label on two opposite sides, like the balls in the model. */
export function createBallTexture(number: number) {
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;

	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.fillStyle = "#f4f2ec";
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		ctx.fillStyle = "#111111";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		for (const x of [WIDTH / 4, (WIDTH * 3) / 4]) {
			ctx.font = "bold 90px system-ui, sans-serif";
			ctx.fillText(getLetterForNumber(number), x, HEIGHT / 2 - 82);
			ctx.font = "bold 160px system-ui, sans-serif";
			ctx.fillText(`${number}`, x, HEIGHT / 2 + 36);
		}
	}

	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}

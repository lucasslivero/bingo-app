import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
	MathUtils,
	Mesh,
	type MeshStandardMaterial,
	NeutralToneMapping,
	PMREMGenerator,
	QuadraticBezierCurve3,
	Quaternion,
	Vector3,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createBallPhysics } from "@/lib/ballPhysics";
import { createBallTexture } from "@/lib/ballTexture";
import { BALL_ENTER_DURATION, BALL_EXIT_DURATION, SPIN_ANIMATION_DURATION } from "@/lib/constants";

export type CagePhase = "idle" | "spinning" | "reveal" | "exit";

type SceneProps = {
	phase: CagePhase;
	number: number;
	onReady: () => void;
};

const CAMERA_POSITION = new Vector3(1.5, 2.1, 6.2);
const CAMERA_TARGET = new Vector3(0.3, 1.2, 0);
// Narrower canvases than this need the camera further away to fit the crank.
const FULL_FIT_ASPECT = 1.3;
const DRUM_TURNS = 2;
const DIMMED_OPACITY = 0.25;

const BALL_START = new Vector3(0, 0.6, 0.3);
const BALL_CONTROL = new Vector3(0, 0.7, 2);
const BALL_START_RADIUS = 0.145;
const BALL_END_RADIUS = 0.5;
const BALL_END_DISTANCE = 2.6;
const BALL_TURNS = 2;

const UP = new Vector3(0, 1, 0);

function Lighting() {
	const gl = useThree((state) => state.gl);
	const scene = useThree((state) => state.scene);
	const invalidate = useThree((state) => state.invalidate);

	useEffect(() => {
		const generator = new PMREMGenerator(gl);
		const room = new RoomEnvironment();
		const environment = generator.fromScene(room, 0.04);
		scene.environment = environment.texture;
		// Kept low so the white balls stay shaded, and visible, on the light theme.
		scene.environmentIntensity = 0.4;
		invalidate();
		return () => {
			scene.environment = null;
			environment.dispose();
			room.dispose();
			generator.dispose();
		};
	}, [gl, scene, invalidate]);

	return <directionalLight position={[3, 6, 3]} intensity={1.6} />;
}

function FitCamera() {
	const camera = useThree((state) => state.camera);
	const { width, height } = useThree((state) => state.size);
	const invalidate = useThree((state) => state.invalidate);

	useLayoutEffect(() => {
		const distance = Math.max(1, FULL_FIT_ASPECT / (width / height));
		camera.position.lerpVectors(CAMERA_TARGET, CAMERA_POSITION, distance);
		camera.lookAt(CAMERA_TARGET);
		invalidate();
	}, [camera, width, height, invalidate]);

	return null;
}

/** Milliseconds since the current phase started, matching the timers in BingoCage. */
function usePhaseTime(phase: CagePhase) {
	const start = useRef({ phase, at: 0 });
	return () => {
		const now = performance.now();
		if (start.current.phase !== phase) start.current = { phase, at: now };
		return now - start.current.at;
	};
}

function Cage({ phase, onReady }: Omit<SceneProps, "number">) {
	const { scene } = useLoader(GLTFLoader, "bingo_cage.glb");
	const reducedMotion = useReducedMotion();
	const phaseTime = usePhaseTime(phase);
	const opacity = useRef(1);

	const { drum, physics, materials } = useMemo(() => {
		const drum = scene.getObjectByName("Drum");
		const balls = scene.getObjectByName("Balls");
		if (!drum || !balls) throw new Error("bingo_cage.glb is missing the Drum or Balls node");

		const materials: MeshStandardMaterial[] = [];
		scene.traverse((object) => {
			if (!(object instanceof Mesh)) return;
			object.material.transparent = true;
			materials.push(object.material);
		});
		return { drum, physics: createBallPhysics(balls.children), materials };
	}, [scene]);

	useEffect(() => onReady(), [onReady]);

	useFrame((_, delta) => {
		const time = phaseTime();

		const dimmed = phase === "reveal";
		opacity.current = MathUtils.damp(opacity.current, dimmed ? DIMMED_OPACITY : 1, 7, delta);
		if (phase === "idle") opacity.current = 1;
		for (const material of materials) material.opacity = opacity.current;

		if (phase === "idle" || reducedMotion) return;

		let drumSpeed = 0;
		if (phase === "spinning") {
			const progress = Math.min(time / SPIN_ANIMATION_DURATION, 1);
			const angle = MathUtils.smoothstep(progress, 0, 1) * DRUM_TURNS * Math.PI * 2;
			if (delta > 0) drumSpeed = Math.max(0, angle - drum.rotation.x) / delta;
			drum.rotation.x = angle;
		} else {
			// Whole turns, so this is the same pose the spin ended in.
			drum.rotation.x = 0;
		}
		physics.update(delta, drumSpeed);
	});

	return <primitive object={scene} />;
}

function DrawnBall({ phase, number }: Omit<SceneProps, "onReady">) {
	const ref = useRef<Mesh>(null);
	const reducedMotion = useReducedMotion();
	const phaseTime = usePhaseTime(phase);
	const texture = useMemo(() => createBallTexture(number), [number]);
	const path = useMemo(
		() => new QuadraticBezierCurve3(BALL_START, BALL_CONTROL, new Vector3()),
		[],
	);
	const turn = useMemo(() => new Quaternion(), []);

	useEffect(() => () => texture.dispose(), [texture]);

	useFrame(({ camera }) => {
		const ball = ref.current;
		if (!ball) return;
		const time = phaseTime();

		ball.visible = phase === "reveal" || phase === "exit";
		if (!ball.visible) return;

		camera.getWorldDirection(path.v2).multiplyScalar(BALL_END_DISTANCE).add(camera.position);

		const entering = phase === "reveal" && !reducedMotion;
		const linear = entering ? Math.min(time / BALL_ENTER_DURATION, 1) : 1;
		const progress = 1 - (1 - linear) ** 3;
		path.getPoint(progress, ball.position);

		let radius = MathUtils.lerp(BALL_START_RADIUS, BALL_END_RADIUS, progress);
		if (phase === "exit") {
			radius *= 1 - MathUtils.smoothstep(time / BALL_EXIT_DURATION, 0, 1);
		}
		ball.scale.setScalar(Math.max(radius, 0.0001));

		// The label is on the ball's +z side, which this turns towards the viewer.
		turn.setFromAxisAngle(UP, (1 - progress) * BALL_TURNS * Math.PI * 2);
		ball.quaternion.copy(camera.quaternion).multiply(turn);
	});

	return (
		<mesh ref={ref} visible={false}>
			<sphereGeometry args={[1, 64, 48]} />
			<meshStandardMaterial map={texture} roughness={0.35} />
		</mesh>
	);
}

export default function BingoCageScene({ phase, number, onReady }: SceneProps) {
	return (
		<Canvas
			aria-hidden
			frameloop={phase === "idle" ? "demand" : "always"}
			dpr={[1, 2]}
			camera={{ position: CAMERA_POSITION, fov: 28 }}
			gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}
		>
			<FitCamera />
			<Lighting />
			<Suspense fallback={null}>
				<Cage phase={phase} onReady={onReady} />
				<DrawnBall phase={phase} number={number} />
			</Suspense>
		</Canvas>
	);
}

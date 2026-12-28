import { type Object3D, Quaternion, Vector3 } from "three";

const BALL_RADIUS = 0.145;
// Furthest a ball centre can be from the drum centre, and from its flat end caps.
const DRUM_RADIUS = 0.845;
const DRUM_HALF_WIDTH = 0.72;
const GRAVITY = 9.8;
const STEP = 1 / 120;
const MAX_STEPS = 6;
const BOUNCE = 0.35;
// How quickly the wires drag a touching ball up to the drum's speed (1/s).
const WALL_GRIP = 2;
const AIR_DAMPING = 0.4;

type Body = { object: Object3D; velocity: Vector3 };

/** Tumbles the balls inside the drum, which spins around the x axis at the origin. */
export function createBallPhysics(objects: Object3D[]) {
	const bodies: Body[] = objects.map((object) => ({ object, velocity: new Vector3() }));
	const normal = new Vector3();
	const wall = new Vector3();
	const axis = new Vector3();
	const roll = new Quaternion();
	let pending = 0;

	function collideWithDrum({ object: { position }, velocity }: Body, drumSpeed: number) {
		if (Math.abs(position.x) > DRUM_HALF_WIDTH) {
			const side = Math.sign(position.x);
			position.x = side * DRUM_HALF_WIDTH;
			if (velocity.x * side > 0) velocity.x *= -BOUNCE;
		}

		const distance = position.length();
		if (distance <= DRUM_RADIUS) return;
		normal.copy(position).divideScalar(distance);
		position.copy(normal).multiplyScalar(DRUM_RADIUS);
		const outward = velocity.dot(normal);
		if (outward > 0) velocity.addScaledVector(normal, -(1 + BOUNCE) * outward);
		wall.set(0, -drumSpeed * position.z, drumSpeed * position.y);
		velocity.lerp(wall, WALL_GRIP * STEP);
	}

	function collidePair(a: Body, b: Body) {
		normal.subVectors(b.object.position, a.object.position);
		const distance = normal.length();
		if (distance >= BALL_RADIUS * 2 || distance === 0) return;
		normal.divideScalar(distance);
		const overlap = (BALL_RADIUS * 2 - distance) / 2;
		a.object.position.addScaledVector(normal, -overlap);
		b.object.position.addScaledVector(normal, overlap);
		const approach = a.velocity.dot(normal) - b.velocity.dot(normal);
		if (approach <= 0) return;
		const impulse = ((1 + BOUNCE) * approach) / 2;
		a.velocity.addScaledVector(normal, -impulse);
		b.velocity.addScaledVector(normal, impulse);
	}

	function step(drumSpeed: number) {
		for (const { object, velocity } of bodies) {
			velocity.y -= GRAVITY * STEP;
			velocity.multiplyScalar(1 - AIR_DAMPING * STEP);
			object.position.addScaledVector(velocity, STEP);
		}
		for (let i = 0; i < bodies.length; i++) {
			for (let j = i + 1; j < bodies.length; j++) collidePair(bodies[i], bodies[j]);
		}
		for (const body of bodies) {
			collideWithDrum(body, drumSpeed);
			const { object, velocity } = body;
			const speed = velocity.length();
			// Below this speed it is only settling jitter, so don't make the ball spin.
			if (speed < 0.15) continue;
			axis.set(velocity.z, 0, -velocity.x);
			if (axis.lengthSq() < 1e-6) continue;
			roll.setFromAxisAngle(axis.normalize(), (speed * STEP) / BALL_RADIUS);
			object.quaternion.premultiply(roll);
		}
	}

	return {
		bodies,
		update(delta: number, drumSpeed: number) {
			pending = Math.min(pending + delta, MAX_STEPS * STEP);
			for (; pending >= STEP; pending -= STEP) step(drumSpeed);
		},
	};
}

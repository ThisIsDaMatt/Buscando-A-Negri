import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTrack, LENGTH, STEP, clamp } from '../src/game/track.ts';
import { Race } from '../src/game/race.ts';

const track = buildTrack(readFileSync(new URL('../public/Spa.csv', import.meta.url), 'utf8'));

test('Closed 3D lap matches the length, altitudes and turn directions in the circuit plan', () => {
	const length = track.samples.reduce((n, a, i) => n + a.p.distanceTo(track.at((i+1)*STEP).p), 0);
	assert.ok(Math.abs(length - 7004) < .5);
	assert.ok(track.pos(LENGTH).equals(track.pos(0)));
	assert.ok(track.at(220).bend > 0);
	assert.ok(track.at(890).bend < 0);
	assert.ok(track.at(960).bend > 0);
	for (const [s, h] of [[0,418],[890,391],[1490,446],[2470,470],[5100,373]]) {
		assert.equal(track.at(s).p.y + 418, h);
	}
});

test('Accelerating without driving cannot win', () => {
	const race = new Race(track);
	for (let i=0; i<90*180 && !race.result; i++) {
		race.step(1/90, {gas:true, brake:false, steer:0});
	}
	assert.equal(race.result, 'lost');
	assert.ok(race.rival.s >= LENGTH);
	assert.ok(race.player.s < LENGTH);
});

test('A pass and a full lap with digital steering and braking can win', () => {
	const race = new Race(track);
	const player = race.player;
	assert.ok(player.s < race.rival.s);
	// Update the simulated inputs five times per second.
	for (let i=0; i<5*180 && !race.result; i++) {
		const corner = track.at(player.s+10).bend;
		const error = -player.x - 1.9 + clamp(corner*player.v**2*.06,-2,2) - player.lateral*.18;
		const input = {
			gas:true,
			brake:player.v > track.advice(player.s,21).speed*.97,
			steer:Math.abs(error) > .9 ? Math.sign(error) : 0,
		};
		for (let j=0; j<18; j++) race.step(1/90, input);
	}
	assert.equal(race.result, 'won');
	assert.ok(player.s >= LENGTH);
	assert.ok(race.rival.s < LENGTH);
	const finish = race.elapsed;
	race.step(1/90, {gas:true, brake:false, steer:0});
	assert.equal(race.elapsed, finish);
});

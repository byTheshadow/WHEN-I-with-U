import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_FILMS, getFilmById } from '../src/apps/camera/cameraConstants.js';
import { CAMERA_ADDITIONAL_FILMS } from '../src/apps/camera/cameraAdditionalFilms.js';

test('existing film IDs and default fallback remain available', () => {
  for (const id of ['none', 'w200', 's400', 'n800', 'q160', 'f100', 'i600',
    'fuji-c200', 'fuji-superia-400', 'fuji-pro-400h', 'fuji-velvia-50']) {
    assert.equal(getFilmById(id).id, id);
  }
  assert.equal(getFilmById('unknown').id, 'w200');
});

test('additional films are registered with unique IDs and valid parameters', () => {
  assert.equal(CAMERA_ADDITIONAL_FILMS.length, 13);
  assert.equal(new Set(CAMERA_FILMS.map(f => f.id)).size, CAMERA_FILMS.length);
  for (const film of CAMERA_ADDITIONAL_FILMS) {
    assert.equal(getFilmById(film.id), film);
    assert.match(film.css, /^(?:(?:brightness|contrast|saturate|sepia|grayscale|hue-rotate)\([-\d.]+(?:deg)?\)\s*)+$/);
    assert.equal(film.lift.length, 3);
    assert.ok(film.lift.every(Number.isFinite));
    assert.ok(film.grain > 0 && film.grain <= 1);
    assert.ok(film.frames > 0);
  }
});

test('film order preserves existing selections and appends the approved presets', () => {
  assert.deepEqual(CAMERA_FILMS.map(f => f.id), [
    'none', 'w200', 's400', 'n800', 'q160', 'f100', 'i600',
    'fuji-c200', 'fuji-superia-400', 'fuji-pro-400h', 'fuji-velvia-50',
    'golden-hour', 'arctic-blue', 'street-archive', 'hardlight-mono', 'soft-matte',
    'cyan-night', 'rose-dream', 'cross-process', 'silver-fog', 'sunset-slide',
    'japanese-mist', 'cinema-daylight', 'silver-screen',
  ]);
  assert.equal(getFilmById().id, 'w200');
  assert.equal(CAMERA_FILMS[0].unfiltered, true);
});

test('additional filter operations and numeric values stay within supported bounds', () => {
  const ranges = {
    brightness: [0.7, 1.4], contrast: [0.7, 1.7], saturate: [0, 1.6],
    sepia: [0, 1], grayscale: [0, 1], 'hue-rotate': [-360, 360],
  };
  for (const film of CAMERA_ADDITIONAL_FILMS) {
    for (const operation of film.css.split(/\s+/)) {
      const match = /^([a-z-]+)\((-?\d+(?:\.\d+)?)(deg)?\)$/.exec(operation);
      assert.ok(match, film.id + ': ' + operation);
      const [, name, number, unit] = match;
      assert.ok(Object.hasOwn(ranges, name), name);
      assert.equal(Boolean(unit), name === 'hue-rotate');
      const [min, max] = ranges[name];
      assert.ok(Number(number) >= min && Number(number) <= max, film.id + ': ' + operation);
    }
    assert.ok(film.lift.every(v => Number.isInteger(v) && v >= 0 && v <= 40));
    assert.match(film.lab, /^#[0-9a-f]{6}$/i);
    assert.match(film.band, /^#[0-9a-f]{6}$/i);
  }
});

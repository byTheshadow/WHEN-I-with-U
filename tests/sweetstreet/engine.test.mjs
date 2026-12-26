import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { readFileSync, statSync } from 'node:fs';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
try {
  const data = await server.ssrLoadModule('/src/apps/sweetstreet/sweetPlayData.js');
  const engine = await server.ssrLoadModule('/src/apps/sweetstreet/sweetPlayEngine.js');
  const street = await server.ssrLoadModule('/src/apps/sweetstreet/sweetStreetData.js');
  const ids = data.SWEET_RECIPES.flatMap((r) => r.decorations);
  assert.equal(new Set(ids).size, 10);
  assert.deepEqual([...new Set(ids)].sort(), Object.keys(street.SWEET_DECO_IMAGES).sort());
  for (const id of ids) {
    const file = 'public/sweetstreet/decorations/' + id + '.png';
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), 256);
    assert.equal(bytes.readUInt32BE(20), 256);
    assert.equal(bytes[25], 6);
    assert.ok(statSync(file).size < 120000);
  }
  for (const [index, recipe] of data.SWEET_RECIPES.entries()) {
    let run = engine.tickRun(engine.createRun(5), 2, () => (index + 0.1) / 5).run;
    const customer = run.customers[0];
    assert.equal(customer.recipeId, recipe.id);
    assert.equal(recipe.decoSlots.length, 2);
    assert.notDeepEqual(recipe.decoSlots[0], recipe.decoSlots[1]);
    assert.equal(engine.gradeTicket(customer, recipe.id, recipe.decorations), 'ok');
    assert.equal(engine.gradeTicket(customer, recipe.id, [...recipe.decorations].reverse()), 'wrongDeco');
    assert.equal(engine.gradeTicket(customer, data.SWEET_RECIPES[(index + 1) % 5].id, recipe.decorations), 'wrongCake');
    assert.equal(engine.checkSequencePick(recipe.decorations, 0, recipe.decorations[1]).correct, false);
    assert.equal(engine.judgeSequenceStep({ wrongCount: 1, elapsedSec: 1, stepKey: 'decoration' }), 'miss');
    assert.equal(engine.judgeBake(recipe, 1), 'miss');
    assert.equal(engine.judgeCream(recipe, 0), 'miss');
    run = engine.submitTicket(run, customer.id, recipe.id, recipe.decorations);
    assert.equal(engine.getCookRecipe(run.customers[0]).id, recipe.id);
    for (let step = 0; step < 4; step++) run = engine.recordStepGrade(run, customer.id, 'perfect');
    const served = engine.serveCustomer(run, customer.id);
    assert.equal(served.stars, 3);
    const final = engine.tickRun(served.run, 180).run;
    const result = engine.finishRun(final);
    assert.equal(result.servedCount, 1);
    assert.equal(result.cakeHearts, 3);
    assert.equal(result.expGain, 30);
    assert.equal(result.bestCombo, 4);
    assert.equal(result.comboHearts, 1);
    assert.equal(result.totalHearts, 6);
    assert.equal(engine.computeCakeStars({ grades: Array(4).fill('perfect'), ticketGrade: 'wrongDeco', patienceRatio: 1 }).stars, 2);
    assert.equal(engine.computeCakeStars({ grades: Array(4).fill('perfect'), ticketGrade: 'wrongCake', patienceRatio: 1 }).stars, 1);
    assert.equal(engine.computeCakeStars({ grades: Array(4).fill('perfect'), ticketGrade: 'ok', patienceRatio: 0.1 }).stars, 2);
  }
  const lost = engine.tickRun(engine.tickRun(engine.createRun(1), 2).run, 101).run;
  assert.equal(lost.lost.length, 1);
  const unfinished = engine.tickRun(engine.tickRun(engine.createRun(1), 2).run, 179).run;
  assert.equal(unfinished.over, true);
  assert.equal(engine.finishRun(unfinished).servedCount, 0);
  console.log('PASS: 10 assets, 5 recipes, slots, grades, caps, rewards, lost and timeout');
} finally {
  await server.close();
}

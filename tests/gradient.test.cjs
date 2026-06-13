const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/function applyGradientToSizes[\s\S]*?\n    \}/);

assert(match, 'applyGradientToSizes should exist');

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(`${match[0]}; this.applyGradientToSizes = applyGradientToSizes;`, sandbox);

const holes = [
  { x: 0, y: 0 },
  { x: 50, y: 50 },
  { x: 100, y: 100 }
];

assert.deepStrictEqual(
  sandbox.applyGradientToSizes(10, holes, {
    enabled: true,
    type: 'left-to-right',
    startCoef: 1,
    endCoef: 0.5
  }),
  [10, 7.5, 5]
);

assert.deepStrictEqual(
  sandbox.applyGradientToSizes(20, holes, {
    enabled: false,
    type: 'top-to-bottom',
    startCoef: 1,
    endCoef: 0.3
  }),
  [20, 20, 20]
);

assert.deepStrictEqual(
  sandbox.applyGradientToSizes(10, holes, {
    enabled: true,
    type: 'top-to-bottom',
    startCoef: 1,
    endCoef: 0.5
  }),
  [5, 7.5, 10]
);

assert.strictEqual(
  sandbox.applyGradientToSizes(10, [{ x: 5, y: 5 }], {
    enabled: true,
    type: 'radial',
    startCoef: 1.2,
    endCoef: 0.4,
    centerX: 0.5,
    centerY: 0.5
  })[0],
  12
);

assert.deepStrictEqual(
  sandbox.applyGradientToSizes(10, holes, {
    enabled: true,
    type: 'sine-wave',
    startCoef: 1,
    endCoef: 0.5,
    frequency: 1
  }),
  [7.5, 5, 7.5]
);

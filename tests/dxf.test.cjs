const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');

function extractFunction(name) {
  const start = html.indexOf(`function ${name}`);
  assert(start >= 0, `${name} should exist`);
  let index = html.indexOf(')', start);
  index = html.indexOf('{', index);
  let depth = 0;
  for (; index < html.length; index += 1) {
    if (html[index] === '{') depth += 1;
    if (html[index] === '}') {
      depth -= 1;
      if (depth === 0) return html.slice(start, index + 1);
    }
  }
  throw new Error(`Could not extract ${name}`);
}

const geometryFunctions = [
  'patternSpacing',
  'shapeBoundsRadius',
  'generateHoleCenters',
  'currentBaseHoleSize',
  'applyGradientToSizes',
  'shapeWithGradientSize',
  'holeRotation',
  'seededAngle',
  'buildDXF',
  'addShapeDXF',
  'addSlotDXF',
  'addLine',
  'addArc',
  'addPolyline',
  'squareLocalPoints',
  'triangleLocalPoints',
  'rotatedPolygon',
  'transformPoint'
].map(extractFunction).join('\n');

const sandbox = { Math, URL: {}, document: {}, window: {}, Blob: class Blob {} };
vm.createContext(sandbox);
vm.runInContext(`
  function degToRad(deg) { return deg * Math.PI / 180; }
  function normalizedAngle(angle) { return ((angle % 360) + 360) % 360; }
  function round(value, decimals = 2) {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
  }
  const state = {
    width: 2000,
    height: 1000,
    pitch: 32,
    slotPitchX: 32,
    slotPitchY: Math.sqrt(3) * 32 / 2,
    edgeClearance: 5,
    layout: 'staggered',
    shape: {
      type: 'circle',
      params: { diameter: 28.1, length: 50, width: 18, side: 26.8 },
      rotation: 0,
      rotationMode: 'fixed'
    },
    holes: []
  };
  ${geometryFunctions}
  this.state = state;
  this.generateHoleCenters = generateHoleCenters;
  this.buildDXF = buildDXF;
`, sandbox);

sandbox.state.holes = sandbox.generateHoleCenters(
  sandbox.state.width,
  sandbox.state.height,
  sandbox.state.shape,
  sandbox.state.layout,
  sandbox.state.edgeClearance
);

const dxf = sandbox.buildDXF(sandbox.state);

assert(dxf.includes('\nSECTION\n'), 'DXF should include sections');
assert(dxf.includes('\nPOLYLINE\n'), 'DXF should use CAD-compatible POLYLINE entities');
assert(dxf.includes('\nVERTEX\n'), 'DXF polylines should include vertices');
assert(dxf.includes('\nSEQEND\n'), 'DXF polylines should terminate with SEQEND');
assert(!dxf.includes('LWPOLYLINE'), 'DXF should avoid LWPOLYLINE for importer compatibility');
assert.strictEqual((dxf.match(/\nCIRCLE\n/g) || []).length, sandbox.state.holes.length);

const gradientDxf = sandbox.buildDXF({
  ...sandbox.state,
  width: 120,
  height: 40,
  shape: {
    type: 'circle',
    params: { diameter: 20, length: 50, width: 18, side: 26.8 },
    rotation: 0,
    rotationMode: 'fixed'
  },
  holes: [
    { x: 20, y: 20, row: 0, col: 0 },
    { x: 100, y: 20, row: 0, col: 1 }
  ],
  gradientConfig: {
    enabled: true,
    type: 'left-to-right',
    startCoef: 1,
    endCoef: 0.5,
    centerX: 0.5,
    centerY: 0.5,
    frequency: 1
  }
});
assert(gradientDxf.includes('\n40\n10\n'), 'gradient DXF should keep the start circle radius');
assert(gradientDxf.includes('\n40\n5\n'), 'gradient DXF should export the smaller end circle radius');

const exportSandbox = {
  Blob: class Blob {
    constructor(parts, options) {
      this.parts = parts;
      this.options = options;
    }
  },
  URL: {
    createObjectURL() { return 'blob:test'; },
    revokeObjectURL(url) { exportSandbox.revoked.push(url); }
  },
  document: {
    body: { appendChild(link) { exportSandbox.appended = link; } },
    createElement() {
      return {
        click() { exportSandbox.clicked = true; },
        remove() { exportSandbox.removed = true; }
      };
    }
  },
  window: {
    setTimeout(callback) { exportSandbox.timers.push(callback); }
  },
  exportBtn: { disabled: false, innerHTML: '', textContent: '' },
  state: { shape: { type: 'circle' }, layout: 'staggered' },
  timers: [],
  revoked: [],
  currentGradientConfig() { return { enabled: false }; },
  buildDXF() { return '0\nEOF'; },
  updateFromParams() { exportSandbox.updated = true; },
  Date: { now() { return 1; } }
};

vm.createContext(exportSandbox);
vm.runInContext(`${extractFunction('exportDXF')}; exportDXF();`, exportSandbox);

assert.strictEqual(exportSandbox.timers.length, 1, 'export should schedule generation');
exportSandbox.timers.shift()();
assert.strictEqual(exportSandbox.updated, true, 'export should sync current parameters before building');
assert.strictEqual(exportSandbox.clicked, true, 'export should trigger the download link');
assert.deepStrictEqual(exportSandbox.revoked, [], 'export should not revoke the object URL immediately');
assert.strictEqual(exportSandbox.timers.length, 1, 'export should schedule object URL cleanup after download starts');
exportSandbox.timers.shift()();
assert.deepStrictEqual(exportSandbox.revoked, ['blob:test']);

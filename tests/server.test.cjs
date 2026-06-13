const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync('serve-local.cjs', 'utf8');
const root = process.cwd();

let handler;
let readPath;
let statusCode;

const sandbox = {
  __dirname: root,
  console,
  require(name) {
    if (name === 'http') {
      return {
        createServer(callback) {
          handler = callback;
          return {
            listen(port, host, callback) {
              if (callback) callback();
            }
          };
        }
      };
    }
    if (name === 'fs') {
      return {
        readFile(filePath, callback) {
          readPath = filePath;
          callback(null, Buffer.from('outside'));
        }
      };
    }
    if (name === 'path') return path;
    throw new Error(`Unexpected require: ${name}`);
  }
};

vm.createContext(sandbox);
vm.runInContext(source, sandbox);

handler(
  { url: '/../Text to CAD pattern-neighbor/secret.txt' },
  {
    writeHead(code) {
      statusCode = code;
    },
    end() {}
  }
);

assert.strictEqual(statusCode, 403, 'server should reject paths outside the project root');
assert.strictEqual(readPath, undefined, 'server should not read outside files');

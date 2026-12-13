// Independent ECMAScript JCS serialization oracle for the Python format tests.
const fs = require('node:fs');
const graph = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const key of ['components', 'wires', 'plc_tags']) {
  graph[key].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key)+':'+canonical(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}
process.stdout.write(canonical(graph));

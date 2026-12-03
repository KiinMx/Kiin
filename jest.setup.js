// jsdom does not expose the WHATWG encoding globals used by the shareable URL
// state. Node provides the same implementations, so wire them into the test DOM.
const { TextEncoder, TextDecoder } = require('node:util');

if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder;
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder;
}

const { createHash, timingSafeEqual } = require('crypto');

function payfastEncode(value) {
  return encodeURIComponent(String(value).trim()).replace(/%20/g, '+')
    .replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

function createPayfastSignature(pairs, passphrase = '') {
  const fields = pairs.filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}=${payfastEncode(value)}`);
  if (passphrase) fields.push(`passphrase=${payfastEncode(passphrase)}`);
  return createHash('md5').update(fields.join('&'), 'utf8').digest('hex');
}

function isValidPayfastSignature(pairs, received, passphrase = '') {
  const expected = Buffer.from(createPayfastSignature(pairs, passphrase), 'hex');
  const actual = Buffer.from(received, 'hex');
  return expected.length === actual.length && expected.length > 0 && timingSafeEqual(expected, actual);
}

function parsePayfastBody(rawBody) {
  return [...new URLSearchParams(rawBody.toString('utf8')).entries()];
}

function isAllowedPayfastIpv4(address) {
  const normalized = String(address).startsWith('::ffff:') ? address.slice(7) : address;
  const octets = normalized.split('.').map(Number);
  if (octets.length !== 4 || octets.some(value => !Number.isInteger(value) || value < 0 || value > 255)) return false;
  const ip = octets.reduce((value, octet) => (value << 8) | octet, 0) >>> 0;
  const ranges = [[0xc5619190, 28], [0x294ab3c0, 27], [0x66d82400, 28], [0x66d82480, 28], [0x907ec18b, 32]];
  return ranges.some(([network, prefix]) => {
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (ip & mask) === (network & mask);
  });
}

module.exports = { createPayfastSignature, isValidPayfastSignature, parsePayfastBody, isAllowedPayfastIpv4, payfastEncode };

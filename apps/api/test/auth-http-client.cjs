const assert = require('node:assert/strict');
const http = require('node:http');
const { base32 } = require('@better-auth/utils/base32');
const { createOTP } = require('@better-auth/utils/otp');
const {
  authBasePath,
} = require('../dist/src/auth/constants/auth.constants.js');
const origin = 'http://localhost:4000';
const webOrigin = 'http://localhost:3001';

let device = 1;
function browser(port) {
  const localAddress = `127.0.0.${++device}`;
  const cookies = new Map();
  let lastHeaders;

  async function request(
    path,
    payload,
    status,
    headers = {},
    method = payload ? 'POST' : 'GET',
  ) {
    const body = payload && JSON.stringify(payload);
    const result = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          localAddress,
          path,
          method,
          headers: {
            origin: webOrigin,
            ...(body ? { 'content-type': 'application/json' } : {}),
            ...(cookies.size
              ? { cookie: [...cookies.values()].join('; ') }
              : {}),
            ...headers,
          },
        },
        (res) => {
          let text = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            text += chunk;
          });
          res.on('end', () => resolve({ res, text }));
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.end(body);
    });

    lastHeaders = result.res.headers;
    assert.equal(
      result.res.statusCode,
      status,
      path + ' returned an unexpected status',
    );
    for (const cookie of lastHeaders['set-cookie'] ?? []) {
      const pair = cookie.split(';', 1)[0];
      const name = pair.split('=', 1)[0];
      if (pair === name + '=') cookies.delete(name);
      else cookies.set(name, pair);
    }
    const data = result.text ? JSON.parse(result.text) : null;
    if (data && typeof data === 'object') {
      assert.equal(Object.hasOwn(data, 'token'), false);
      if (data.session)
        assert.equal(Object.hasOwn(data.session, 'token'), false);
    }
    return data;
  }

  return {
    headers: () => lastHeaders,
    cookieHeader: () => [...cookies.values()].join('; '),
    request,
    call: (path, payload, status = 200, headers) =>
      request(authBasePath + path, payload, status, headers),
    me: (status = 200) => request('/api/v1/users/me', null, status),
    access: (role, status = 200) =>
      request('/api/v1/users/access/' + role, null, status),
  };
}

function otpFromUri(uri) {
  const encoded = new URL(uri).searchParams.get('secret');
  return createOTP(new TextDecoder().decode(base32.decode(encoded)));
}

module.exports = { browser, otpFromUri, origin, webOrigin };

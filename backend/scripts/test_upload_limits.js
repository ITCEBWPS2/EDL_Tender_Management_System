const http = require('http');

function post(path, body, token) {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const req = http.request({
      hostname: 'localhost',
      port: 5010,
      path,
      method: 'POST',
      headers
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data || '{}') }));
    });
    req.on('error', reject);
    req.write(JSON.stringify(body));
    req.end();
  });
}

function uploadMultipart(path, token, filename, fileBuffer, mimeType) {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const pre = Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="files"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
    );
    const post = Buffer.from(`\r\n--${boundary}--\r\n`);
    const fullBody = Buffer.concat([pre, fileBuffer, post]);

    const req = http.request({
      hostname: 'localhost',
      port: 5010,
      path,
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'multipart/form-data; boundary=' + boundary,
        'Content-Length': fullBody.length
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let parsed = {};
        try { parsed = JSON.parse(data); } catch(e) { parsed = { raw: data }; }
        resolve({ status: res.statusCode, body: parsed });
      });
    });
    req.on('error', reject);
    req.write(fullBody);
    req.end();
  });
}

async function run() {
  const loginRes = await post('/api/auth/login', { email: 'testc1@test.com', password: 'password123' });
  const token = loginRes.body.token;
  console.log('Login OK');

  const seq = String(Math.floor(1000 + Math.random() * 8999));
  const recordRes = await post('/api/records', {
    tenderNumber: 'WPSII/T/2026/' + seq,
    plCode: 'A' + seq,
    relevantTo: 'Civil',
    category: 'Works',
    description: 'Tender for upload test'
  }, token);
  const recordId = recordRes.body._id || recordRes.body.id;
  console.log('Record created:', recordId);

  // Test 1: Small file (1 KB)
  const smallBuf = Buffer.alloc(1024, 'A');
  const smallRes = await uploadMultipart('/api/records/' + recordId + '/documents', token, 'small.pdf', smallBuf, 'application/pdf');
  console.log('Small file test status:', smallRes.status, 'message:', smallRes.body.message);

  // Test 2: Large file (11 MB > 10 MB)
  const largeBuf = Buffer.alloc(11 * 1024 * 1024, 'B');
  const largeRes = await uploadMultipart('/api/records/' + recordId + '/documents', token, 'large.pdf', largeBuf, 'application/pdf');
  console.log('Large file test status:', largeRes.status, 'message:', largeRes.body.message);

  if ((smallRes.status === 200 || smallRes.status === 201) && largeRes.status === 413) {
    console.log('ALL TESTS PASSED: Small file accepted (201/200), Large file rejected with 413 and message: ' + largeRes.body.message);
  } else {
    console.error('TEST FAILED!');
    process.exit(1);
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

const http = require('http');

const body = JSON.stringify({ q: 'hukum thalaivar' });
const req = http.request({
  hostname: 'localhost',
  port: 5000,
  path: '/api/v1/tracks/search/youtube?q=' + encodeURIComponent('hukum thalaivar'),
  method: 'GET',
  timeout: 15000,
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('Search status:', res.statusCode);
    const tracks = JSON.parse(data);
    if (tracks.length > 0) {
      const t = tracks[0];
      console.log('First track:', t.id, t.title);
      // Now try stream endpoint
      const req2 = http.request({
        hostname: 'localhost',
        port: 5000,
        path: `/api/v1/tracks/stream/${t.id}?title=${encodeURIComponent(t.title)}&quality=best`,
        method: 'GET',
        timeout: 35000,
      }, (res2) => {
        let d2 = '';
        res2.on('data', c => d2 += c);
        res2.on('end', () => {
          console.log('Stream status:', res2.statusCode);
          console.log('Stream body:', d2.slice(0, 300));
        });
      });
      req2.on('error', e => console.error('Stream error:', e.message));
      req2.end();
    } else {
      console.log('No tracks found');
    }
  });
});
req.on('error', e => console.error('Search error:', e.message));
req.setTimeout(15000, () => { req.destroy(); console.log('Search timeout'); });
req.end();

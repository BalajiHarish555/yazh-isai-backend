const ytdl = require('youtube-dl-exec');

// Simulate exactly what the backend does
async function resolveVideoId(videoId) {
  const info = await ytdl(`https://www.youtube.com/watch?v=${videoId}`, {
    dumpSingleJson: true,
    format: 'bestaudio[acodec*=opus][abr>=256]/bestaudio[acodec*=opus][abr>=192]/bestaudio[acodec*=opus]/bestaudio[acodec*=aac][abr>=192]/bestaudio[acodec*=aac]/bestaudio/bestaudio*',
    formatSort: ['abr', 'tbr', 'quality', 'codec'],
    noCheckCertificates: true,
    noWarnings: true,
    noPlaylist: true,
    socketTimeout: 15,
    retries: 2,
    extractorArgs: 'youtube:player_client=android,web,tv',
  });
  console.log('info type:', typeof info, 'is string?', typeof info === 'string');
  let meta;
  if (typeof info === 'string') {
    try { meta = JSON.parse(info); } catch { meta = null; }
  } else {
    meta = info;
  }
  console.log('meta url type:', typeof meta?.url, 'len:', (meta?.url || '').length);
  const resultUrl = typeof meta?.url === 'string' ? meta.url.trim() : null;
  console.log('resultUrl:', resultUrl ? 'YES (' + resultUrl.slice(0, 80) + ')' : 'NULL');
  
  if (resultUrl && !resultUrl.includes('ytimg.com')) {
    const abr = Number(meta.abr || meta.tbr || 0);
    const estimatedBitrate = abr > 0 ? Math.round(abr) : 128;
    const isWebm = resultUrl.includes('mime=audio%2Fwebm') || meta.ext === 'webm' || (meta.acodec || '').includes('opus');
    console.log('abr:', abr, 'isWebm:', isWebm, 'estimatedBitrate:', estimatedBitrate);
    return { streamUrl: resultUrl, bitrate: estimatedBitrate };
  }
  console.log('WARNING: URL looks invalid (image/storyboard?), skipping');
  return null;
}

resolveVideoId('aqz-KE-bpKQ').then(r => console.log('Result:', JSON.stringify(r)));

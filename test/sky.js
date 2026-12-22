module.exports = async ({ js, shot, ok, wait, cmd }) => {
  await wait(2600);
  for (const [n, hr] of [['day', 13], ['night', 23]]) { await js(`(WORLDS.hour=${hr},World.set('currents'),World.set('sky'))`); await wait(1000); await shot(n); }
  for (let i = 1; i <= 3; i++) { cmd('space-n', i); await wait(900); ok('space ' + i + ' world ' + await js('World.name'), await js(`World.name===WORLDS.names[${i - 1}]`)); }
  await js(`openTab('https://www.youtube.com/watch?v=aqz-KE-bpKQ')`); await wait(9000); await shot('video-colours'); console.log('body classes:', await js('document.body.className'), 'playing', await js('!!active().playing'));
};

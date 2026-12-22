module.exports = async ({ js, guest, wait, U }) => {
  await wait(1000); await js(`navigate(active(),'${U}/')`); await wait(1200);
  const g = await guest(), t0 = Date.now();
  g.executeJavaScript(`navigator.mediaDevices.getUserMedia({audio:true}).then(()=>'granted',e=>e.name+': '+e.message)`, true).then(r => console.log('audio', r, Date.now() - t0));
  for (let i = 0; i < 14; i++) { await wait(1000); if (await js(`!!$('#perm .card')`)) { console.log('card after', Date.now() - t0); break; } }
  g.executeJavaScript(`Notification.requestPermission()`, true).then(r => console.log('notif', r));
  await wait(600); console.log('asks', await js('asks.map(a=>a.permission)'));
  await js(`$$('#perm .btn')[0]?.click()`); await wait(500); console.log('asks', await js('asks.map(a=>a.permission)'));
  await js(`$$('#perm .btn')[0]?.click()`); await wait(500);
};

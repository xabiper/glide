module.exports = async ({ js, shot, ok, wait, shells, U }) => {
  await wait(2200); await js(`navigate(active(),'${U}/')`); await wait(900); const { win } = [...shells.values()][0], send = m => win.webContents.send('ev', { type: 'update', notes: '', pct: 0, ...m });
  ok('no pill without an update', await js(`$('#update').getBoundingClientRect().height===0`));
  send({ state: 'downloading', version: '9.9.9', pct: 40 }); await wait(700); ok('quiet while downloading', await js(`$('#update').getBoundingClientRect().height===0`));
  send({ state: 'ready', version: '9.9.9' }); await wait(900); await shot('pill'); ok('pill shows', await js(`$('#update button').offsetHeight===48 && $('#update').textContent.includes('New update released') && $('#update').textContent.includes('9.9.9') && $$('#update span,#update small').every(e=>e.scrollWidth<=e.clientWidth)`));
  await js('prefs()'); await wait(700); await js(`$('#prefs').scrollTo(0,9999)`); await wait(200); await shot('settings'); ok('settings offers it', await js(`[...$$('#prefs button')].some(b=>b.textContent==='Update now')`)); await js(`hideCard('#prefs')`); await wait(300);
  await js(`document.body.classList.add('win')`); await wait(300); await shot('windows-buttons'); await js(`document.body.classList.remove('win')`);
  await js('toggleSide(true)'); await wait(600); send({ state: 'idle' }); send({ state: 'ready', version: '9.9.9' }); await wait(700); await shot('collapsed'); ok('collapsed: toast offers it', await js(`$('#toasts').textContent.includes('9.9.9')`));
};

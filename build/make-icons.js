// Bundles the few Lucide icons we use (ISC licence) and the Readability source into plain scripts for the UI.
const fs = require('fs'), path = require('path');
const names = `crosshair trophy toggle-right shield-check list-checks alarm-clock mouse-pointer-click bot move user minus square sparkle square-pen paperclip arrow-up terminal file-text image mouse-pointer-2 text-cursor-input keyboard scan-text app-window layers wand-sparkles brain notebook-pen ear star minimize-2 file-down list copy file-music megaphone-off circle-user log-out clock bell camera sparkles panel-left arrow-left arrow-right arrow-up-right rotate-cw x plus search globe lock lock-open shield shield-check sliders-horizontal book-open zap moon picture-in-picture-2 camera link bookmark history download settings layout-grid columns-2 volume-2 volume-x play pause house graduation-cap hammer gamepad-2 music heart star flame leaf rocket palette coffee code car trash-2 pin corner-down-left calculator command triangle-alert check folder-open mic video bell external-link clipboard maximize-2 eye-off hat-glasses printer minus chevron-up chevron-down copy sparkles undo-2 wifi-off cloud timer crop pencil table move-up-right highlighter grid-3x3 rewind fast-forward key-round fingerprint eye dices lock-keyhole lock-keyhole-open refresh-cw skip-forward skip-back shuffle repeat repeat-1 list-music ellipsis disc-3 list-plus list-end volume-1 mic-vocal library circle-play clapperboard image-down file-plus images gauge sun scan-eye footprints chevrons-up feather ghost infinity eye-off snowflake key door-open skull venetian-mask package magnet flower-2 cloud-check cloud-off cloud-upload laptop`.split(/\s+/);
const out = {};
for (const n of names) {
  const f = path.join(__dirname, '../node_modules/lucide-static/icons', n + '.svg');
  if (!fs.existsSync(f)) { console.error('missing icon', n); process.exitCode = 1; continue; }
  out[n] = fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
}
fs.mkdirSync(path.join(__dirname, '../ui/gen'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../ui/gen/icons.js'), 'window.ICONS=' + JSON.stringify(out) + ';\n');
const r = fs.readFileSync(path.join(__dirname, '../node_modules/@mozilla/readability/Readability.js'), 'utf8');
fs.writeFileSync(path.join(__dirname, '../ui/gen/readability.js'), 'window.READABILITY_SRC=' + JSON.stringify(r) + ';\n');
console.log(names.length, 'icons');

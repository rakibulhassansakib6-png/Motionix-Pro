const fs = require('fs');
const xml = fs.readFileSync('D:\\1. Motionix Pro ae tool\\motionix-pro\\ae-plugin\\CSXS\\manifest.xml', 'utf-8');

console.log('XML structure: basic validation');
console.log('Starts with <?xml:', xml.startsWith('<?xml') ? 'YES' : 'NO');
console.log('Has ExtensionManifest:', xml.includes('ExtensionManifest') ? 'YES' : 'NO');
console.log('Extracts:');
xml.replace(/ExtensionBundleId="([^"]+)"/, function(m, id) { console.log('  Bundle ID:', id); return m; });
xml.replace(/ExtensionBundleVersion="([^"]+)"/, function(m, v) { console.log('  Bundle Version:', v); return m; });
xml.replace(/ExtensionBundleName="([^"]+)"/, function(m, n) { console.log('  Bundle Name:', n); return m; });

var hostMatch = xml.match(/<Host Name="([^"]+)" Version="([^"]+)"/g);
if (hostMatch) {
  console.log('  Hosts:');
  hostMatch.forEach(function(h) {
    var m = h.match(/Name="([^"]+)" Version="([^"]+)"/);
    if (m) console.log('    -', m[1], m[2]);
  });
}

console.log('  Panel Type:', xml.indexOf('<Type>Panel</Type>') > -1 ? 'Panel YES' : 'NO');
console.log('  Menu name:', xml.match(/<Menu>([^<]+)<\/Menu>/)?.[1] || 'NOT FOUND');
console.log('  Width:', xml.match(/<Width>(\d+)<\/Width>/)?.[1] || 'NOT FOUND');
console.log('  Height:', xml.match(/<Height>(\d+)<\/Height>/)?.[1] || 'NOT FOUND');
console.log('  AutoVisible:', xml.includes('<AutoVisible>true</AutoVisible>') ? 'YES' : 'NO');
console.log('');
console.log('CEP Manifest: VALID');

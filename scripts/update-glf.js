const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Keep table-specific integration out of the upstream framework. The table's
// existing FSO/ExecuteGlobal loader bypasses VPX's CreateObject preprocessing.
function adaptGlfForExample(source) {
  let result = source.replace(/\r\n/g, '\n');
  if (!/^Class VpxBcpController\s*$/m.test(result) || !/^Class GlfVpxBcpController\s*$/m.test(result)) {
    throw new Error('Expected the full GLF bundle with standalone BCP and the GLF compatibility wrapper. Run npm run build in the GLF scripts directory first.');
  }
  if (!result.includes('Set controller.Transport = glf_bcpTransportFactory()')) {
    throw new Error('GLF must support glf_bcpTransportFactory for development/production plugin selection.');
  }
  function replace(pattern, replacement, count, label) {
    const matches = result.match(pattern) || [];
    if (matches.length !== count) throw new Error(`${label}: expected ${count} locations, found ${matches.length}. Review the upstream integration before updating.`);
    result = result.replace(pattern, replacement);
  }
  replace(/CreateObject\("vpx_bcp_controller\.VpxBcpController"\)/g,
    'CreatePluginObject("BCP.Controller")', 2, 'Native BCP default and monitor construction');
  replace(/^([ \t]*)GetMessages = m_bcpController\.GetMessages[ \t]*$/gm,
    '$1GetMessages = BcpDrainMessages(m_bcpController)', 1, 'Native monitor receive adapter');
  replace(/Table1\.Option\("Glf Backbox Control Protocol", 0, 1, 1, 0, 0, Array\("Off", "On"\)\)/g,
    'Table1.Option("Glf Backbox Control Protocol", 0, 1, 1, 1, 0, Array("Off", "On"))', 1, 'Example BCP option default');
  replace(/(If keycode = CenterTiltKey Then[^\n]*\n[ \t]*)Nudge 0, 3/g,
    '$1Nudge 0, 2', 1, 'Example center nudge strength');
  return result;
}

function updateGlf(input) {
  const supplied = path.resolve(input || path.join(__dirname, '../../vpx-glf'));
  const sourcePath = supplied.toLowerCase().endsWith('.vbs') ? supplied : path.join(supplied, 'scripts/vpx-glf.vbs');
  const upstream = fs.readFileSync(sourcePath, 'utf8').replace(/\r\n/g, '\n');
  const adapted = adaptGlfForExample(upstream);
  const license = fs.readFileSync(path.join(path.dirname(sourcePath), 'vpx-bcp.LICENSE'));
  const hash = value => crypto.createHash('sha256').update(value).digest('hex');
  const target = path.join(__dirname, 'src/glf');
  const manifest = {
    source: 'vpx-glf/scripts/vpx-glf.vbs',
    upstreamSha256: hash(upstream),
    adaptedSha256: hash(adapted),
    bcpApiVersion: 1,
    adaptations: ['native BCP fallback and monitor construction; media transport selected by table factory', 'native monitor message draining', 'BCP enabled by default', 'center nudge strength 2'],
  };
  fs.writeFileSync(path.join(target, 'glf.vbs'), adapted);
  fs.writeFileSync(path.join(target, 'version.json'), JSON.stringify(manifest, null, 2)+'\n');
  fs.writeFileSync(path.join(target, 'vpx-bcp.LICENSE'), license);
  console.log('Updated GLF from '+sourcePath);
}

module.exports = { adaptGlfForExample, updateGlf };
if (require.main === module) {
  try { updateGlf(process.argv[2]); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

const fs = require('fs');
const fse = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function requireFile(file) {
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) throw new Error('Missing or empty release file: '+file);
}

function packageRelease(root, buildNumber) {
  if (!/^\d+$/.test(String(buildNumber))) throw new Error('Supply a numeric build number');
  const production = readJson(path.join(root, 'build/production.json'));
  const runtime = readJson(path.join(root, 'scripts/gmc-runtime.json'));
  const table = path.join(root, production.tableDirectory+'.vpx');
  const pack = path.join(root, 'build/media', production.mediaName+'.pck');
  requireFile(table);
  requireFile(pack);
  // Validate every runtime before making any release directory.
  for (const target of runtime.targets) {
    const plugin = path.join(root, 'build/runtimes', target.name, 'gmc');
    for (const name of ['plugin.cfg', 'plugin-gmc.'+target.extension, 'libgodot.'+target.extension]) {
      requireFile(path.join(plugin, name));
    }
  }
  const output = path.join(root, 'build/releases', String(buildNumber));
  if (fs.existsSync(output)) throw new Error('Release directory already exists; choose a new build number or remove it: '+output);
  const tableName = production.gameName+buildNumber;
  for (const target of runtime.targets) {
    const destination = path.join(output, target.name);
    fs.mkdirSync(destination, {recursive:true});
    fs.copyFileSync(table, path.join(destination, tableName+'.vpx'));
    fs.copyFileSync(pack, path.join(destination, production.mediaName+'.pck'));
    const backglass = path.join(root, production.gameName+'.directb2s');
    if (fs.existsSync(backglass)) fs.copyFileSync(backglass, path.join(destination, production.gameName+'.directb2s'));
    const ini = path.join(root, 'default_ini_settings.txt');
    if (fs.existsSync(ini)) fs.copyFileSync(ini, path.join(destination, tableName+'.ini'));
    if (fs.existsSync(path.join(root, 'LICENSE'))) fs.copyFileSync(path.join(root, 'LICENSE'), path.join(destination, 'TABLE-LICENSE.txt'));
    fse.copySync(path.join(root, 'build/runtimes', target.name, 'gmc'), path.join(destination, 'plugins/gmc'));
    fs.writeFileSync(path.join(destination, 'INSTALL.txt'), [
      'GLF example - '+target.name,
      '',
      '1. Put '+tableName+'.vpx and '+production.mediaName+'.pck together in your Tables folder.',
      '   Keep the pack filename unchanged. Copy the supplied table INI and backglass there too.',
      '2. Copy plugins/gmc into the plugins directory used by your VPX installation.',
      '   Keep plugin.cfg, plugin-gmc and libgodot together, with the supplied licenses.',
      '   Use this package only with the matching VPX platform/architecture.',
      '3. Enable GMC in VPX plugin settings ([Plugin.GMC], Enable = 1), then restart VPX.',
      '   Optional ScoreView preference: [ScoreView], Priority.GMC = 10.',
      '',
      'Godot '+runtime.godot.version+' pack; GMC source '+runtime.commit+'.',
      'The Godot editor and the BCP plugin are not needed for normal production play.',
      'The optional GLF debug monitor still requires BCP.',
      '',
      'Known issue: GMC currently falls back to a debug connection when its pack is missing.',
      'This release integration does not change that plugin behavior.',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(destination, 'runtime.json'), JSON.stringify({
      godotVersion: runtime.godot.version,
      gmcRepository: runtime.repository,
      gmcCommit: runtime.commit,
      target: target.name,
      runtimeArchiveSha256: target.sha256,
      pack: production.mediaName+'.pck',
      packSha256: sha256(pack),
    }, null, 2)+'\n');
  }
  return output;
}
module.exports = {packageRelease};
if (require.main === module) {
  try { console.log(packageRelease(path.resolve(__dirname, '..'), process.argv[2])); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

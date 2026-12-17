const fs = require('fs');
const fse = require('fs-extra');
const path = require('path');

function replaceOnce(source, pattern, replacement, label) {
  const matches = source.match(pattern) || [];
  if (matches.length !== 1) throw new Error('Expected exactly one '+label+', found '+matches.length);
  return source.replace(pattern, replacement);
}

function productionScript(source) {
  let result = replaceOnce(source, /^Dim glf_production_mode : glf_production_mode = (?:False|True)\r?$/gm,
    'Dim glf_production_mode : glf_production_mode = True', 'production flag');
  return replaceOnce(result, /^Dim glf_FuncCount : glf_FuncCount = (?:0|9999)\r?$/gm,
    'Dim glf_FuncCount : glf_FuncCount = 9999', 'cached function counter');
}

function productionDisplay(source) {
  // VPX serializes this link; its flasher scripting API has no setter.
  // Change only media links, preserving geometry, unrelated controllers and ids.
  return source.replace(/("image_src_link"\s*:\s*")ctrl:\/\/BCP\/display(\?[^"]*)"/gi,
    '$1ctrl://gmc/display$2"');
}

function prepareProduction(root) {
  const gameName = fs.readFileSync(path.join(root, 'gamename.txt'), 'utf8').trim();
  if (!/^[\w-]+$/.test(gameName)) throw new Error('gamename.txt must contain a safe table folder name');
  const scriptPath = path.join(root, 'scripts/dest/prod/tablescript.vbs');
  const script = productionScript(fs.readFileSync(scriptPath, 'utf8'));
  const names = [...script.matchAll(/^\s*Const cGameName\s*=\s*"([^"]+)"/gmi)];
  if (names.length !== 1 || !/^[\w-]+$/.test(names[0][1])) throw new Error('Expected one safe CGameName constant');
  if (!/^Dim bcpExeName : bcpExeName = CGameName & "_gmc"\r?$/m.test(script)) {
    throw new Error('Review pack naming: GLF no longer uses CGameName & "_gmc"');
  }
  const build = path.join(root, 'build');
  fs.mkdirSync(build, {recursive:true});
  // Fresh staging avoids stale assets and never modifies the editable table.
  const staging = fs.mkdtempSync(path.join(build, 'table-'));
  const tableDirectory = path.join(staging, gameName);
  fse.copySync(path.join(root, gameName), tableDirectory);
  let displays = 0;
  const items = path.join(tableDirectory, 'gameitems');
  for (const name of fs.readdirSync(items).filter(name => name.endsWith('.json'))) {
    const file = path.join(items, name);
    const original = fs.readFileSync(file, 'utf8');
    const updated = productionDisplay(original);
    if (original !== updated) {
      fs.writeFileSync(file, updated);
      displays++;
    }
  }
  if (displays === 0) throw new Error('No BCP display links found in the production table');
  const dataPath = path.join(tableDirectory, 'gamedata.json');
  const data = fs.readFileSync(dataPath, 'utf8');
  fs.writeFileSync(dataPath, replaceOnce(data, /"locked"\s*:\s*\d+/g, '"locked": 1', 'table lock'));
  fs.writeFileSync(path.join(tableDirectory, 'script.vbs'), script);
  fs.writeFileSync(scriptPath, script);
  const manifest = {
    gameName,
    mediaName: names[0][1]+'_gmc',
    tableDirectory: path.relative(root, tableDirectory).split(path.sep).join('/'),
    displayController: 'gmc',
    displayFiles: displays,
  };
  fs.writeFileSync(path.join(build, 'production.json'), JSON.stringify(manifest, null, 2)+'\n');
  return manifest;
}
module.exports = {productionScript, productionDisplay, prepareProduction};
if (require.main === module) {
  try { console.log(JSON.stringify(prepareProduction(path.resolve(__dirname, '..')), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

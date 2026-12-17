const fs = require('fs');
const fse = require('fs-extra');
const path = require('path');
const os = require('os');
const assert = require('assert');
const {prepareProduction, productionScript, productionDisplay} = require('../prepare-production');
const {packageRelease} = require('../package-release');
const root = path.resolve(__dirname, '../..');
const runtime = JSON.parse(fs.readFileSync(path.join(root, 'scripts/gmc-runtime.json')));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'glf-release-test-'));
function write(file, content) {
  const target = path.join(temp, file);
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, content);
}
const sourceScript = [
  'Const cGameName = "StableName"',
  'Dim bcpExeName : bcpExeName = CGameName & "_gmc"',
  'Dim glf_production_mode : glf_production_mode = False',
  'Dim glf_FuncCount : glf_FuncCount = 0',
].join('\n');
const flasher = fs.readFileSync(path.join(root, 'VPXExampleGLF/gameitems/Flasher.DMD.json'), 'utf8');
write('gamename.txt', 'Editable-Dev\n');
write('scripts/dest/prod/tablescript.vbs', sourceScript);
write('scripts/dest/vpx/tablescript.vbs', 'development output');
write('Editable-Dev/script.vbs', 'development loader');
write('Editable-Dev/gamedata.json', '{"locked":0,"untouched":123}\n');
write('Editable-Dev/gameitems/Flasher.DMD.json', flasher);
write('Editable-Dev/gameitems/Flasher.Other.json', '{"image_src_link":"ctrl://Other/display?id=1"}');
write('default_ini_settings.txt', '[TableOption]\nGlf Backbox Control Protocol = 1\n');
write('Editable-Dev.directb2s', 'backglass');
write('scripts/gmc-runtime.json', JSON.stringify(runtime));
write('LICENSE', 'table license');
try {
  const prepared = prepareProduction(temp);
  assert.strictEqual(prepared.mediaName, 'StableName_gmc', 'pack uses CGameName, not folder or release version');
  assert.strictEqual(prepared.displayFiles, 1);
  const tableFolder = path.join(temp, prepared.tableDirectory);
  const changedFlasher = fs.readFileSync(path.join(tableFolder, 'gameitems/Flasher.DMD.json'), 'utf8');
  assert.strictEqual(changedFlasher.replace('ctrl://gmc/', 'ctrl://BCP/'), flasher, 'only the display controller changes');
  assert.strictEqual(fs.readFileSync(path.join(temp, 'Editable-Dev/gameitems/Flasher.DMD.json'), 'utf8'), flasher);
  assert.strictEqual(fs.readFileSync(path.join(temp, 'Editable-Dev/script.vbs'), 'utf8'), 'development loader');
  assert.strictEqual(fs.readFileSync(path.join(temp, 'scripts/dest/vpx/tablescript.vbs'), 'utf8'), 'development output');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(tableFolder, 'gamedata.json'))), {locked:1,untouched:123});
  const script = fs.readFileSync(path.join(tableFolder, 'script.vbs'), 'utf8');
  assert(script.includes('glf_production_mode = True'));
  assert(script.includes('glf_FuncCount = 9999'));
  assert.strictEqual(productionScript(script), script, 'flag preparation is repeatable');
  assert.throws(() => productionScript(sourceScript.replace('glf_production_mode', 'renamed_mode')), /production flag/);
  assert.throws(() => productionScript(sourceScript+'\n'+sourceScript), /exactly one/);
  assert.strictEqual(productionDisplay('{"image_src_link":"ctrl://BCP/display?id=42"}'),
    '{"image_src_link":"ctrl://gmc/display?id=42"}');
  assert.strictEqual(productionDisplay('{"image_src_link":"ctrl://Other/display?id=42"}'),
    '{"image_src_link":"ctrl://Other/display?id=42"}');

  write(prepared.tableDirectory+'.vpx', 'test table');
  assert.throws(() => packageRelease(temp, 10), /Missing or empty release file.*pck/);
  write('build/media/StableName_gmc.pck', 'test pack');
  for (const target of runtime.targets) {
    assert(/^[a-f0-9]{64}$/.test(target.sha256));
    for (const file of ['plugin.cfg','plugin-gmc.'+target.extension,'libgodot.'+target.extension,'licenses/license.txt']) {
      write('build/runtimes/'+target.name+'/gmc/'+file, target.name+'/'+file);
    }
  }
  assert.throws(() => packageRelease(temp, '../bad'), /numeric build number/);
  const missing = path.join(temp, 'build/runtimes', runtime.targets[0].name, 'gmc/libgodot.'+runtime.targets[0].extension);
  const originalRuntime = fs.readFileSync(missing);
  fs.unlinkSync(missing);
  assert.throws(() => packageRelease(temp, 11), /Missing or empty release file.*libgodot/);
  assert(!fs.existsSync(path.join(temp, 'build/releases/11')), 'incomplete runtimes produce no packages');
  fs.writeFileSync(missing, originalRuntime);
  const output = packageRelease(temp, 12);
  for (const target of runtime.targets) {
    const release = path.join(output, target.name);
    assert.strictEqual(fs.readFileSync(path.join(release, 'StableName_gmc.pck'), 'utf8'), 'test pack');
    assert.strictEqual(fs.readFileSync(path.join(release, 'Editable-Dev12.vpx'), 'utf8'), 'test table');
    assert.strictEqual(fs.readFileSync(path.join(release, 'plugins/gmc/libgodot.'+target.extension), 'utf8'),
      target.name+'/libgodot.'+target.extension, 'runtime architecture matches package');
    assert(fs.existsSync(path.join(release, 'plugins/gmc/licenses/license.txt')));
    assert(fs.existsSync(path.join(release, 'Editable-Dev12.ini')));
    assert(fs.existsSync(path.join(release, 'Editable-Dev.directb2s')));
    assert(!fs.existsSync(path.join(release, 'bcp-controller')));
    assert(!fs.readdirSync(release).some(name => /\.(exe|x86_64|app)$/.test(name)));
    const manifest = JSON.parse(fs.readFileSync(path.join(release, 'runtime.json')));
    assert.strictEqual(manifest.gmcCommit, runtime.commit);
    assert.strictEqual(manifest.target, target.name);
    assert.strictEqual(manifest.pack, 'StableName_gmc.pck');
  }
  assert.throws(() => packageRelease(temp, 12), /already exists/);
  console.log('Production flag, display switching, source preservation and all '+runtime.targets.length+' release packages verified.');
  // Only remove this test's freshly allocated directory under the OS temp root.
  assert(path.dirname(temp) === path.resolve(os.tmpdir()) && path.basename(temp).startsWith('glf-release-test-'));
  fse.removeSync(temp);
} catch (error) {
  console.error('Release test artifacts retained at '+temp);
  throw error;
}

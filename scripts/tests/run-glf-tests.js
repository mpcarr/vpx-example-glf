const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const framework = read('src/glf/glf.vbs');
const bundle = read('dest/vpx/tablescript.vbs');
const manifest = JSON.parse(read('src/glf/version.json'));
function check(condition, message) { if (!condition) throw new Error(message); }
check(crypto.createHash('sha256').update(framework).digest('hex') === manifest.adaptedSha256, 'Framework differs from imported snapshot');
check(bundle.includes(framework), 'Development table is not using the latest imported framework');
for (const declaration of ['Class VpxBcpController','Class GlfVpxBcpController','Function CreateVpxBcpController()']) {
  check(bundle.split('\n'+declaration+'\n').length === 2, 'Expected one '+declaration);
}
const initialization = read('src/vpx/04_ZINI_Table_Initialization_and_Exiting.vbs');
check(initialization.indexOf('ConfigureExampleBcp()') < initialization.indexOf('Glf_Init(Table1)'), 'Media settings must precede GLF initialization');
function scripts(directory) {
  return fs.readdirSync(directory).sort().flatMap(name => {
    const file = path.join(directory,name);
    return fs.statSync(file).isDirectory() ? scripts(file) : (/\.vbs$/i.test(name) ? [file] : []);
  });
}
// Execute the real framework, shows and game configuration with only VPX
// lights and the native transport represented by small test doubles.
const game = scripts(path.join(root,'src/game')).concat(scripts(path.join(root,'src/glf/yamlshows')))
  .map(file=>fs.readFileSync(file,'utf8')).join('\n');
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'example-glf-smoke-'));
const combined = path.join(temp,'configuration.vbs');
fs.writeFileSync(combined, framework+'\n'+game);
for (const scenario of ['development', 'debug', 'production']) {
  console.log('Checking '+scenario);
  const result = spawnSync('cscript.exe',['//nologo',path.join(__dirname,'glf-configuration-tests.vbs'),combined,scenario],{cwd:temp,encoding:'utf8',timeout:60000,maxBuffer:1024*1024});
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  if (result.error || result.status !== 0 || !/^\d+ assertions; 0 failures\.$/m.test(result.stdout || '')) {
    if (result.error) console.error(result.error.message);
    console.error('Test source retained at '+combined);
    process.exit(1);
  }
}
fs.unlinkSync(combined);
fs.rmdirSync(temp);
console.log('Imported snapshot, generated table and game configuration verified.');

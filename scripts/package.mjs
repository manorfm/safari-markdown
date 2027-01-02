import { execFileSync } from "node:child_process";
execFileSync(process.execPath, ["scripts/build.mjs"], { stdio: "inherit" });
execFileSync(
  "python3",
  [
    "-c",
    `
from pathlib import Path
import zipfile, hashlib, json
source=Path('extension'); out=Path('dist'); out.mkdir(exist_ok=True)
samples=Path('examples/navigation')
version=json.loads((source/'manifest.json').read_text())['version']
# Único pacote de teste temporário; sem harness ou instalador auxiliar.
target=out/f'safari-markdown-{version}.zip'
folders=('vendor','fonts','images','diagnostics','_locales')
with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
 files=[f for f in source.iterdir() if f.is_file()]+[f for d in folders for f in (source/d).rglob('*') if f.is_file()]
 for file in sorted(files):
  info=zipfile.ZipInfo(file.relative_to(source).as_posix(),(2026,12,26,0,0,0)); info.compress_type=zipfile.ZIP_DEFLATED; info.external_attr=0o100644<<16
  archive.writestr(info,file.read_bytes())
 for file in sorted(samples.rglob('*')):
  if not file.is_file(): continue
  name='exemplos/'+file.relative_to(samples).as_posix()
  info=zipfile.ZipInfo(name,(2026,12,27,0,0,0)); info.compress_type=zipfile.ZIP_DEFLATED; info.external_attr=0o100644<<16
  archive.writestr(info,file.read_bytes())
 info=zipfile.ZipInfo('TESTAR-NAVEGACAO.mjs',(2026,12,27,0,0,0)); info.compress_type=zipfile.ZIP_DEFLATED; info.external_attr=0o100644<<16
 archive.writestr(info,Path('examples/TESTAR-NAVEGACAO.mjs').read_bytes())
with zipfile.ZipFile(target) as archive:
 assert 'manifest.json' in archive.namelist()
 assert archive.testzip() is None
 for name in archive.namelist():
  original=Path('examples/TESTAR-NAVEGACAO.mjs') if name=='TESTAR-NAVEGACAO.mjs' else samples/name.removeprefix('exemplos/') if name.startswith('exemplos/') else source/name
  assert archive.read(name)==original.read_bytes()
print(str(target),target.stat().st_size,hashlib.sha256(target.read_bytes()).hexdigest())
`,
  ],
  { stdio: "inherit" },
);

"""Package the production build, with index.html at the ZIP root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re

root = Path(__file__).resolve().parent
dist = root / 'dist'
index = dist / 'index.html'
if not index.is_file():
    raise SystemExit('Run npm run build before packaging the upload.')
for asset in re.findall(r'(?:src|href)="([^"]+)"', index.read_text(encoding='utf-8')):
    if asset.startswith(('https://', 'http://', 'data:')):
        continue
    if asset.startswith('/') or not (dist / asset).is_file():
        raise SystemExit(f'Invalid or missing upload asset: {asset}')
archive = root / 'E2-Island-upload.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED) as bundle:
    for path in sorted(dist.rglob('*')):
        if path.is_file():
            bundle.write(path, path.relative_to(dist).as_posix())
print(f'Upload this playable build: {archive}')

"""Repackage generated DLSample data for Unity's Import Package dialog."""
from pathlib import Path
import io,re,tarfile
root=Path(__file__).resolve().parents[1]
folder=root/'Assets'/'SmokeRoute'
output=root.parent/'SmokeRoute-Hard-2.15.unitypackage'
with tarfile.open(output,'w:gz',format=tarfile.USTAR_FORMAT,compresslevel=4) as out:
    for p in [folder]+sorted(p for p in folder.iterdir() if p.is_file() and p.suffix in ('.asset','.prefab','.wav')):
        meta=Path(str(p)+'.meta').read_bytes()
        guid=re.search(rb'guid: ([0-9a-f]{32})',meta).group(1).decode()
        directory=tarfile.TarInfo(guid+'/')
        directory.type=tarfile.DIRTYPE
        directory.mode=0o755
        out.addfile(directory)
        data={'asset.meta':meta,'pathname':p.relative_to(root).as_posix().encode()}
        if p.is_file():data['asset']=p.read_bytes()
        for key,b in data.items():
            item=tarfile.TarInfo(guid+'/'+key)
            item.size=len(b)
            out.addfile(item,io.BytesIO(b))
with tarfile.open(output,'r:gz') as archive:
    names=[m.name for m in archive if m.name.endswith('/pathname')]
    assert len(names)==5
    for n in names:
        path=root/archive.extractfile(n).read().decode()
        assert path.exists()
        if path.is_file():
            assert archive.extractfile(n.replace('/pathname','/asset')).read()==path.read_bytes()
print('Verified 4 assets and folder:',output.name)

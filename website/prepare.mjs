// One-time local asset preparation. The normal build never accesses the network.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { projects, upstream } from './content.mjs';
import { prepareRelease } from './releases.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const inventory = JSON.parse(await fs.readFile(path.join(root, '.cache/refresh-inventory.json'), 'utf8'));
const oldLogos = JSON.parse(await fs.readFile(path.resolve(root, '../../audit/logos.json'), 'utf8'));
const oldCatalogue = JSON.parse(await fs.readFile(path.join(root, 'catalogue.json'), 'utf8'));
const supplements = JSON.parse(await fs.readFile(path.join(root, 'media-supplement.json'), 'utf8'));
const raw = (id, value) => /^https?:/.test(value) ? value : `https://raw.githubusercontent.com/MrMybal/${id}/${inventory.find(row=>row.name===id)?.defaultBranch||'main'}/${value.replace(/^\.\//,'')}`;
const slug = id => id.toLowerCase().replaceAll('_', '-');
const logoLike = value => /logo|branding|(?:^|\/)icons?\/|mark\.svg|favicon|cyimg-document\.png/i.test(value);
const provenance = [];
const warnings = [];
const cache = new Map();

async function asset(id, candidates, kind) {
  for (const remote of [...new Set(candidates.filter(Boolean))]) {
    try {
      let result = cache.get(remote);
      if (!result) {
        const response = await fetch(remote, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const type = response.headers.get('content-type') || '';
        if (!type.startsWith('image/')) throw new Error(`Not an image: ${type}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0,10);
        const extension = type.includes('svg') ? 'svg' : type.includes('webp') ? 'webp' : type.includes('jpeg') ? 'jpg' : type.includes('gif') ? 'gif' : 'png';
        const local = `assets/projects/${slug(id)}/${kind}-${hash}.${extension}`;
        await fs.mkdir(path.dirname(path.join(root, local)), { recursive: true });
        await fs.writeFile(path.join(root, local), bytes);
        result = { local, remote, bytes: bytes.length };
        cache.set(remote, result);
        provenance.push({ project:id, ...result });
      }
      return result.local;
    } catch (error) { warnings.push({ project:id, remote, reason:error.message }); }
  }
  return null;
}

async function check(url) {
  if (!url) return null;
  try { const response = await fetch(url, { method:'HEAD', signal:AbortSignal.timeout(12000) }); return response.ok ? url : null; }
  catch { return null; }
}

const rows = [];
for (let offset=0; offset<projects.length; offset+=6) {
  await Promise.all(projects.slice(offset, offset+6).map(async p => {
    const source = inventory.find(row => row.name === p.id);
    if (!source || source.error) throw new Error(`Missing verified source for ${p.id}`);
    const readme = await fs.readFile(path.join(root, '.cache/refresh-readmes', `${p.id}.md`), 'utf8');
    const header = readme.slice(0, Math.max(readme.indexOf('</table>')+8, 1400));
    const inlineLogo = [...readme.matchAll(/<img[^>]+src="([^"]+)"[^>]*>/g)].find(m => logoLike(m[1]) || /alt="[^"]*logo/i.test(m[0]))?.[1];
    const logoCandidates = [inlineLogo && raw(p.id,inlineLogo), ...source.images.filter(logoLike).map(u=>raw(p.id,u)), oldLogos[p.id]];
    const logo = await asset(p.id, logoCandidates, 'logo');
    const allImages=[...readme.matchAll(/<img[^>]+src="([^"]+)"|!\[[^\]]*\]\(([^)]+)\)/g)].map(match=>(match[1]||match[2]).replace(/\s+"[^"]*"$/,''));
    const captures = [...new Set([...allImages,...(supplements[p.id]||[])])].filter(u=>!logoLike(u)&&!/(contrib\.rocks|badge|shields\.io)/i.test(u)&&!['image.png','images/photo.jpg'].includes(u));
    const screenshots = [];
    const limit = p.group==='apps'?6:p.group==='tools'?4:p.group==='libraries'?4:2;
    const imageHashes = new Set();
    for (let i=0; i<captures.length&&screenshots.length<limit; i++) {
      const local = await asset(p.id,[raw(p.id,captures[i])],`view-${i+1}`);
      const hash=local?.match(/-([a-f0-9]{10})\./)?.[1];
      if (local&&!imageHashes.has(hash)) {screenshots.push(local);imageHashes.add(hash);}
    }
    const old = oldCatalogue.find(row=>row.id===p.id);
    const showcase = await check(source.showcase[0] || old?.showcase);
    const manual = await check(source.manual[0] || old?.manual || (p.id==='CyUI' ? 'https://mrmybal.github.io/CyUI/Documentation/Documentation.html#/en/overview' : null));
    const plainHeader = header.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
    const license = plainHeader.match(/\b(?:AGPL-3\.0(?:-or-later|-only)?|GPL-3\.0(?:-or-later|-only)?|Apache-2\.0|MIT|BSD-3-Clause)\b/i)?.[0] || (/GNU GPL v3|GNU GPL v3\.0/i.test(plainHeader) ? 'GPL-3.0' : null);
    const status = plainHeader.match(/ALPHA\s*[—-]\s*EXPERIMENTAL|EXPERIMENTAL PROTOTYPE|DEVELOPMENT PREVIEW|IN DEVELOPMENT|Active development|PROTOTYPE|EXPERIMENTAL|ALPHA|BETA|\bRELEASE\b/i)?.[0]?.toUpperCase() || null;
    let version = plainHeader.match(/(?:version|version[s]?|IDE version|Source version|Library and Desktop Tool|Core package)\s+(\d+\.\d+(?:\.\d+)?(?:[\w.\-]+)?)/i)?.[1] || plainHeader.match(/\b(\d+\.\d+\.\d+(?:[-.][\w.-]+)?)\b/)?.[1] || null;
    const release = prepareRelease(source,p);
    rows.push({...p, slug:slug(p.id), logo, screenshots, repo:`https://github.com/MrMybal/${p.id}`, showcase, manual, license, status, version, release, upstream:upstream[p.id]||null});
  }));
  console.log(`Prepared ${Math.min(offset+6,projects.length)}/${projects.length} projects`);
}
rows.sort((a,b)=>projects.findIndex(p=>p.id===a.id)-projects.findIndex(p=>p.id===b.id));
if (new Set(rows.map(p=>p.id)).size!==projects.length) throw new Error('Duplicate project');
const lostArtwork=rows.filter(row=>{
  const previous=oldCatalogue.find(item=>item.id===row.id);
  return (previous?.logo&&!row.logo)||(previous?.screenshots.length&&!row.screenshots.length);
});
if(lostArtwork.length)throw new Error(`Refresh would remove verified artwork: ${lostArtwork.map(row=>row.id).join(', ')}. Check network access and source paths before replacing the catalogue.`);
const prepared=rows.map(({id,slug,logo,screenshots,repo,showcase,manual,license,status,version,release})=>({id,slug,logo,screenshots,repo,showcase,manual,license,status,version,release}));
await fs.writeFile(path.join(root,'catalogue.json'), JSON.stringify(prepared,null,2)+'\n');
provenance.sort((a,b)=>a.project.localeCompare(b.project)||a.local.localeCompare(b.local));
await fs.writeFile(path.join(root,'assets/sources.json'), JSON.stringify(provenance,null,2)+'\n');
await fs.writeFile(path.join(root,'.cache/asset-warnings.json'), JSON.stringify(warnings,null,2)+'\n');
await fs.writeFile(path.join(root,'assets/NOTICE.txt'), 'Project logos and application captures are reproduced from the public project repositories listed in sources.json. Their original authorship, licenses and notices remain applicable. Adaptations identify their upstream projects in the catalogue. No application interface was fabricated.\n');
console.log(JSON.stringify({projects:rows.length, logos:rows.filter(p=>p.logo).length, captures:rows.reduce((n,p)=>n+p.screenshots.length,0), showcases:rows.filter(p=>p.showcase).length, warnings:warnings.length}));

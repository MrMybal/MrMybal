import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { projects as authoredProjects } from './content.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(root,'dist/website');
const prepared=JSON.parse(await fs.readFile(path.join(root,'catalogue.json'),'utf8'));
const catalogue=authoredProjects.map(project=>({...prepared.find(item=>item.id===project.id),...project}));
const expected=[...['index','apps','libraries','tools','plugins','showcases','downloads','credits','404'].map(n=>n+'.html'),...catalogue.map(p=>'projects/'+p.slug+'.html')];
const errors=[];
let links=0,images=0,translations=0;
const exists=async p=>{try{await fs.access(p);return true;}catch{return false;}};
for(const file of expected){
  const location=path.join(output,file);
  if(!await exists(location)){errors.push(`Missing page: ${file}`);continue;}
  const html=await fs.readFile(location,'utf8');
  if(/independent French developer|développeur français|Hi, I|Bonjour, moi|about\.html|cyberaliendev\.com|CyberAlien/.test(html))errors.push(`Personal presentation still present: ${file}`);
  if(!html.includes('<html lang="en">'))errors.push(`Missing English default: ${file}`);
  if(!html.includes('id="main"')||!html.includes('id="image-dialog"'))errors.push(`Missing shared page structure: ${file}`);
  for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    const value=match[1].replaceAll('&amp;','&');
    if(/^(https?:|data:)/.test(value))continue;
    if(value==='#'){errors.push(`Placeholder link in ${file}`);continue;}
    if(value.startsWith('#'))continue;
    const target=path.resolve(path.dirname(location),decodeURIComponent(value.split(/[?#]/)[0]));
    if(!target.startsWith(output+path.sep)||!await exists(target))errors.push(`${file}: missing ${value}`);
    links++;
  }
  for(const match of html.matchAll(/data-en="([^"]*)" data-fr="([^"]*)"/g)){
    translations++;if(!match[1]||!match[2])errors.push(`Empty translation in ${file}`);
  }
  const settingsMatch=html.match(/<script>window\.SITE=([\s\S]*?);<\/script>/);
  if(!settingsMatch){errors.push(`Missing page configuration: ${file}`);continue;}
  const settings=JSON.parse(settingsMatch[1]);
  if(!settings.title[1]||!settings.description[1])errors.push(`Missing French metadata in ${file}`);
  for(const gallery of Object.values(settings.galleries))for(const image of gallery){
    if(!await exists(path.resolve(path.dirname(location),image.src)))errors.push(`Missing gallery asset in ${file}: ${image.src}`);
    if(!image.alt.en||!image.alt.fr)errors.push(`Missing image translation in ${file}`);
  }
  images+=(html.match(/<img /g)||[]).length;
}
for(const name of ['styles.css','site.js']){
  const bytes=name==='styles.css'?Buffer.from((await fs.readFile(path.join(root,'styles.css'),'utf8'))+'\n'+(await fs.readFile(path.join(root,'presentation.css'),'utf8'))+'\n'+(await fs.readFile(path.join(root,'downloads.css'),'utf8'))):await fs.readFile(path.join(root,name));
  const hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,12);
  const expectedAsset=`site.${hash}.${name.endsWith('.css')?'css':'js'}`;
  if(!await exists(path.join(output,'assets',expectedAsset)))errors.push(`Missing content-hashed asset: ${expectedAsset}`);
}
if(new Set(catalogue.map(p=>p.id)).size!==catalogue.length)errors.push('Duplicate project identity');
if(catalogue.some(p=>!p.summary.en||!p.summary.fr||p.focus.en.length!==p.focus.fr.length))errors.push('Incomplete project translation');
const showcase=await fs.readFile(path.join(output,'showcases.html'),'utf8');
for(const p of catalogue){
  if(!showcase.includes(`href="projects/${p.slug}.html"`))errors.push(`Missing showcase entry: ${p.id}`);
  if(!p.release)continue;
  if(!p.release.url.startsWith(p.repo+'/releases/tag/'))errors.push(`Invalid release source: ${p.id}`);
  const detail=await fs.readFile(path.join(output,'projects',p.slug+'.html'),'utf8');
  for(const asset of p.release.downloads){
    if(!asset.url.startsWith(p.repo+'/releases/download/'+encodeURIComponent(p.release.tag)+'/')&&!asset.url.startsWith(p.repo+'/releases/download/'+p.release.tag+'/'))errors.push(`Package is outside its release: ${asset.name}`);
    if(!asset.bytes||!asset.platform||!asset.kind||/payload|^cyinstall-|sha256|\.json$/i.test(asset.name))errors.push(`Internal or invalid download: ${asset.name}`);
    if(!detail.includes(`href="${asset.url.replaceAll('&','&amp;')}"`))errors.push(`Missing download link: ${p.id} / ${asset.name}`);
  }
}
const profileReadme=await fs.readFile(path.join(root,'../README.md'),'utf8');
const firstCatalogueLink=profileReadme.indexOf('https://mrmybal.github.io/MrMybal/');
if(firstCatalogueLink<0||firstCatalogueLink>700)errors.push('GitHub Pages must be prominent in the profile README');
if(!profileReadme.includes('https://mrmybal.github.io/MrMybal/showcases.html'))errors.push('Profile README is missing the complete showcase link');
const report={pages:expected.length,projects:catalogue.length,logos:catalogue.filter(p=>p.logo).length,captures:catalogue.reduce((n,p)=>n+p.screenshots.length,0),showcaseEntries:catalogue.length,externalShowcases:catalogue.filter(p=>p.showcase).length,publishedReleases:catalogue.filter(p=>p.release).length,downloadableProjects:catalogue.filter(p=>p.release?.downloads.length).length,downloadLinks:catalogue.reduce((total,p)=>total+(p.release?.downloads.length||0),0),checkedLocalLinks:links,imageReferences:images,translatedTextNodes:translations,errors};
await fs.writeFile(path.join(root,'.cache/static-verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(errors.length)process.exitCode=1;

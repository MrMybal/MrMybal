// Only public GitHub release assets are used. Internal payloads and updater engines
// are deliberately excluded from the end-user package selector.
export function prepareRelease(source, project) {
  const release = source.releases?.find(item => !item.draft);
  if (!release) return null;
  const assets = release.assets.filter(asset => asset.state === 'uploaded' && asset.bytes > 0);
  const downloads = [];
  for (const asset of assets) {
    const name = asset.name;
    if (/^cyinstall-|payload|checksum|sha256|documentation|(?:^|[-_])source|ffmpeg|legacy|trust|(?:^|[-_])sdk|plugin/i.test(name)) continue;
    let kind = null;
    if (/websetup.*\.(exe|run)$/i.test(name)) kind = 'online';
    else if (/(setup|installer).*\.(exe|run|msi)$/i.test(name)) kind = 'setup';
    else if (/\.deb$/i.test(name)) kind = 'deb';
    else if (/\.rpm$/i.test(name)) kind = 'rpm';
    else if (/\.appimage$/i.test(name)) kind = 'appimage';
    else if (/\.dmg$/i.test(name)) kind = 'dmg';
    else if (/\.apk$/i.test(name)) kind = 'apk';
    else if (/portable.*\.(zip|exe)$/i.test(name)) kind = 'portable';
    else if (/\.(zip|xpi)$/i.test(name)) kind = 'archive';
    if (!kind) continue;
    const platform = /\.apk$/i.test(name) ? 'Android / Quest' : /\.xpi$|chrome|firefox/i.test(name) ? 'Browser' : /linux|\.deb$|\.rpm$|\.appimage$/i.test(name) ? 'Linux' : /windows|win[-_]?x64|win64|\.exe$|\.msi$/i.test(name) ? 'Windows' : /macos|darwin|\.dmg$/i.test(name) ? 'macOS' : null;
    if (!platform) continue;
    const architecture = /arm64|aarch64/i.test(name) ? 'arm64' : /x64|amd64|win64/i.test(name) ? 'x64' : /x86|win32/i.test(name) ? 'x86' : null;
    downloads.push({name, url:asset.url, bytes:asset.bytes, kind, platform, architecture});
  }
  // A raw application ZIP can be a payload rather than a self-contained portable.
  // Prefer explicitly complete portable packages when the release supplies them.
  const selected = downloads.filter(asset => asset.kind !== 'archive' || !downloads.some(other => other.platform === asset.platform && other.architecture === asset.architecture && ['portable','setup'].includes(other.kind)));
  const order = ['setup','online','portable','deb','rpm','appimage','dmg','apk','archive'];
  selected.sort((a,b) => a.platform.localeCompare(b.platform) || order.indexOf(a.kind)-order.indexOf(b.kind) || a.name.localeCompare(b.name));
  return {tag:release.tag, publishedAt:release.publishedAt, url:release.url, prerelease:release.prerelease, downloads:selected};
}

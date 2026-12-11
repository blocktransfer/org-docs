'use strict';

const fs = require('node:fs');
const path = require('node:path');

const baseline = '0.3.0';

function versionParts(version) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) return null;
  return version.split('.').map(BigInt);
}

function compareVersions(left, right) {
  const a = versionParts(left), b = versionParts(right);
  if (!a || !b) throw new Error('Expected canonical documentation version');
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function isMajorRelease(version) {
  const parts = versionParts(version);
  return !!parts && parts[0] > 0n && parts[1] === 0n && parts[2] === 0n;
}

// Both the snapshot and its archived navigation belong to the release.
function isMajorArchivePath(filename) {
  if (typeof filename !== 'string') return false;
  const version = filename.match(/^versions\/(?:archive-([^/]+)(?:\/|$)|sidebars\/version-([^/]+)\.json$)/);
  return !!version && isMajorRelease(version[1] || version[2]);
}

function effectiveVersion(versions, asOf = 'current') {
  if (asOf !== 'current' && !versionParts(asOf)) return null;
  if (asOf !== 'current' && compareVersions(asOf, baseline) < 0) return null;
  const releases = [baseline, ...versions.filter(isMajorRelease)];
  return releases.filter(v => asOf === 'current' || compareVersions(v, asOf) <= 0)
    .sort((a, b) => compareVersions(b, a))[0];
}

function effectiveBylaws(siteDir, asOf = 'current') {
  const versionsDir = path.join(siteDir, 'versions');
  const versions = fs.readdirSync(versionsDir, {withFileTypes: true})
    .filter(entry => entry.isDirectory() && entry.name.startsWith('archive-'))
    .map(entry => entry.name.slice('archive-'.length));
  const version = effectiveVersion(versions, asOf);
  if (!version) return null;
  const archive = path.join(versionsDir, 'archive-' + version);
  const filename = path.join(archive, 'bylaws.md');
  // Never fall back to a draft or to an older release if the selected archive is incomplete.
  if (!fs.lstatSync(filename).isFile()) throw new Error('Missing regular bylaws source: ' + filename);
  const source = fs.readFileSync(filename, 'utf8');
  if (!source.trim()) throw new Error('Empty bylaws source: ' + filename);
  return {version, source};
}

module.exports = {baseline, compareVersions, isMajorRelease, isMajorArchivePath, effectiveVersion, effectiveBylaws};

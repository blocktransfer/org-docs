'use strict';

const fs = require('node:fs');
const path = require('node:path');

function cleanDocusaurusCache(siteDir) {
  // Remark plugins can change generated MDX without changing the source Markdown.
  // Do not reuse compiled modules from a previous deployment or release.
  for (const directory of ['.docusaurus', 'node_modules/.cache']) {
    fs.rmSync(path.join(siteDir, directory), {recursive: true, force: true});
  }
}

module.exports = {cleanDocusaurusCache};

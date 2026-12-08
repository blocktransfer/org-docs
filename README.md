# BlockTransfer Org Docs

This repository is a TypeScript Docusaurus site for BlockTransfer organization documentation and downloadable records.

## Development

```bash
npm install
npm start
```

## Build

```bash
npm run build
```

## CSV references

Place public CSV files under `static/ref/`. The site generates a readable table
at the reference path with `.csv` replaced by `/view`. Current documentation
links to existing CSV references automatically open their previews. The original
`.csv` URL remains available for direct downloads, including from the preview.
Archived documentation retains its original links.

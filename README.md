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

## Public reference files

Store PDF records in `static/pdf` and Markdown references in `static/md`, retaining their subject and year directories. Keep Excel and CSV records in `static/ref` with their existing paths. On Vercel, `/pdf/treasury/us/1` serves `static/pdf/treasury/us/1.pdf` directly. Existing PDF and Markdown `/ref/` links redirect to their new URLs; PDF URLs omit the extension. Excel and CSV URLs remain unchanged. Use a Vercel preview to exercise the routing rules in `vercel.json`; the plain Docusaurus development server serves physical filenames.

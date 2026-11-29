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

Store records in `static/pdf`, `static/xlsx`, `static/csv`, or `static/md` according to their file format, retaining their subject and year directories. On Vercel, `/pdf/treasury/us/1` serves `static/pdf/treasury/us/1.pdf` directly. Existing `/ref/` links redirect to the new format-specific URLs; PDF URLs omit the extension, while other formats retain theirs. Use a Vercel preview to exercise the routing rules in `vercel.json`; the plain Docusaurus development server serves physical filenames.

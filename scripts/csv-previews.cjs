"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");

function parseCsv(input) {
  const text = input.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", state = "start";
  const finishField = () => {
    row.push(field);
    field = "";
    state = "start";
  };
  const finishRow = () => {
    finishField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (state === "quoted") {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else state = "closed";
      } else field += char;
      continue;
    }
    if (char === ",") finishField();
    else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      finishRow();
    } else if (state === "closed") {
      throw new Error("Unexpected character after quoted CSV field");
    } else if (char === '"') {
      if (state !== "start") throw new Error("Unexpected quote in CSV field");
      state = "quoted";
    } else {
      state = "unquoted";
      field += char;
    }
  }
  if (state === "quoted") throw new Error("Unterminated quoted CSV field");
  if (row.length || state !== "start") finishRow();
  return rows;
}

function splitRows(rows) {
  const hasTitle = rows.length > 1 && rows[0].length === 1 &&
    rows[0][0] !== "" && rows[1].length > 1;
  const title = hasTitle ? rows[0][0] : null;
  const [header = [], ...body] = hasTitle ? rows.slice(1) : rows;
  const width = body.reduce((max, row) => Math.max(max, row.length), header.length);
  return {title, header, body, width};
}

function previewPath(rawUrl) {
  return rawUrl.replace(/\.csv$/i, "/view");
}

// Discover only already-public reference assets. Do not follow symlinks.
function findCsvFiles(directory, segments = []) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, {withFileTypes: true})
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => {
      const parts = [...segments, entry.name];
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) return findCsvFiles(file, parts);
      if (!entry.isFile() || !/\.csv$/i.test(entry.name)) return [];
      const rawUrl = "/ref/" + parts.map(encodeURIComponent).join("/");
      return [{file, rawUrl}];
    });
}

function csvPreviews(context) {
  const directory = path.join(context.siteDir, "static", "ref");
  return {
    name: "reference-csv-previews",
    getPathsToWatch() {
      return [path.join(directory, "**", "*.[cC][sS][vV]")];
    },
    async loadContent() {
      return findCsvFiles(directory).map(({file, rawUrl}) => {
        try {
          return {
            rawUrl,
            filename: path.basename(file),
            ...splitRows(parseCsv(fs.readFileSync(file, "utf8"))),
          };
        } catch (error) {
          throw new Error("Invalid CSV reference " + rawUrl + ": " + error.message);
        }
      });
    },
    async contentLoaded({content, actions}) {
      const seen = new Set();
      for (const data of content) {
        const route = previewPath(data.rawUrl);
        if (seen.has(route)) throw new Error("Duplicate CSV preview route: " + route);
        seen.add(route);
        const name = createHash("sha256").update(data.rawUrl).digest("hex") + ".json";
        actions.addRoute({
          path: route,
          component: "@site/src/components/CSVPage.tsx",
          exact: true,
          modules: {data: await actions.createData(name, JSON.stringify(data))},
        });
      }
    },
  };
}

// Archived documents retain their original links. Only current links to actual
// public CSVs are redirected to previews; raw links elsewhere remain valid.
function remarkCsvPreviews(options = {}) {
  const siteDir = options.siteDir ?? path.resolve(__dirname, "..");
  const directory = path.join(siteDir, "static", "ref");
  return (tree, file) => {
    if (/(?:^|[\\/])versioned_docs[\\/]/.test(file?.path ?? "")) return;
    const known = new Map(findCsvFiles(directory).map(({rawUrl}) => [
      decodeURI(rawUrl), previewPath(rawUrl),
    ]));
    function visit(node) {
      if (!node || typeof node !== "object") return;
      if (["link", "definition"].includes(node.type) &&
          typeof node.url === "string" && /^\/ref\/[^?#]+\.csv$/i.test(node.url)) {
        try {
          const route = known.get(decodeURI(node.url));
          if (route) node.url = route;
        } catch {
          // Leave malformed URLs to the normal link validator.
        }
      }
      if (Array.isArray(node.children)) node.children.forEach(visit);
    }
    visit(tree);
  };
}

module.exports = csvPreviews;
module.exports.parseCsv = parseCsv;
module.exports.splitRows = splitRows;
module.exports.previewPath = previewPath;
module.exports.remarkCsvPreviews = remarkCsvPreviews;

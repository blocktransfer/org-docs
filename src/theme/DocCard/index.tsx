import React, {type ReactNode} from "react";
import clsx from "clsx";
import isInternalUrl from "@docusaurus/isInternalUrl";
import {useDocsVersion, useVersions} from "@docusaurus/plugin-content-docs/client";
import {extractLeadingEmoji} from "@docusaurus/theme-common/internal";
import OriginalDocCard from "@theme-original/DocCard";
import type {Props} from "@theme/DocCard";
import styles from "./styles.module.css";

function normalizePath(href: string): string {
  return href.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
}

export default function DocCard({item}: Props): ReactNode {
  const version = useDocsVersion();
  const versions = useVersions(version.pluginId);

  // Use the actual versioned route rather than deriving a document ID from
  // the URL. Custom slugs and archived versions need not match filenames.
  let description = item.description;
  if (item.type === "category" && description == null) {
    const customDescription = item.customProps?.description;
    const href = item.href;
    const currentVersion = versions.find(({name}) => name === version.version);
    const doc = href && isInternalUrl(href)
      ? currentVersion?.docs.find(({path}) =>
          normalizePath(path) === normalizePath(href))
      : undefined;
    description = typeof customDescription === "string"
      ? customDescription
      : doc && version.docs[doc.id]?.description;
  }

  // Keep the source metadata intact, but represent disclosure status with
  // the card icon rather than a repeated prefix in the visible description.
  let label = item.label;
  if (item.type === "link" && item.docId) {
    const docDescription = description ?? version.docs[item.docId]?.description;
    const status = /^(Public|Redacted):\s*/.exec(docDescription ?? "");
    if (status && docDescription != null) {
      const icon = status[1] === "Public" ? "👁️" : "🔒";
      label = `${icon} ${extractLeadingEmoji(item.label).rest.trim()}`;
      description = docDescription.slice(status[0].length);
    }
  }

  // Preserve Docusaurus's own layout, link behavior, and count fallback.
  return (
    <OriginalDocCard
      item={{
        ...item,
        label,
        description,
        className: clsx(item.className, styles.card),
      }}
    />
  );
}

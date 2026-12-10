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

  // Examination responses identify redacted public copies in their descriptions.
  const docDescription = item.type === "link" && item.docId
    ? version.docs[item.docId]?.description
    : undefined;
  const redacted = item.type === "link" &&
    /^Redacted:\s*/.test(description ?? docDescription ?? "");
  const label = redacted
    ? `🔒 ${extractLeadingEmoji(item.label).rest.trim()}`
    : item.label;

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

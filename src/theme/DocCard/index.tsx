import React, {type ReactNode} from "react";
import clsx from "clsx";
import isInternalUrl from "@docusaurus/isInternalUrl";
import {useDocsVersion, useVersions} from "@docusaurus/plugin-content-docs/client";
import {extractLeadingEmoji} from "@docusaurus/theme-common/internal";
import {usePluginData} from "@docusaurus/useGlobalData";
import OriginalDocCard from "@theme-original/DocCard";
import type {Props} from "@theme/DocCard";
import styles from "./styles.module.css";

function normalizePath(href: string): string {
  return href.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
}

export default function DocCard({item}: Props): ReactNode {
  const version = useDocsVersion();
  const versions = useVersions(version.pluginId);

  // Resolve linked category pages by their actual versioned routes.
  const currentVersion = versions.find(({name}) => name === version.version);
  const docId = item.type === "link"
    ? item.docId
    : item.href && isInternalUrl(item.href)
      ? currentVersion?.docs.find(({path}) =>
          normalizePath(path) === normalizePath(item.href!))?.id
      : undefined;

  let description = item.description;
  if (item.type === "category" && description == null) {
    const customDescription = item.customProps?.description;
    description = typeof customDescription === "string"
      ? customDescription
      : docId ? version.docs[docId]?.description : undefined;
  }

  const icons = usePluginData("doc-card-icons") as Record<
    string, Record<string, Record<string, {
      icon: string;
      legacyDescription?: string;
    }>>
  >;
  let label = item.label;
  const entry = docId ? icons[version.pluginId]?.[version.version]?.[docId] : undefined;
  if (entry) {
    label = `${entry.icon} ${extractLeadingEmoji(item.label).rest.trim()}`;
    if (item.description == null && entry.legacyDescription != null) {
      description = entry.legacyDescription;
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

import React from "react";
import {useLocation} from "@docusaurus/router";
import {ThemeClassNames} from "@docusaurus/theme-common";
import IconEdit from "@theme/Icon/Edit";
import OriginalEditThisPage from "@theme-original/EditThisPage";
import type {Props} from "@theme/EditThisPage";

export default function EditThisPage(props: Props) {
  const {pathname} = useLocation();
  const page = pathname.replace(/\/+$/, "");
  if (page !== "/docs/bylaws" && page !== "/docs/bylaws-proposed") {
    return <OriginalEditThisPage {...props}/>;
  }

  return (
    <a
      href="https://github.com/blocktransfer/org-docs/edit/main/docs/bylaws.md"
      target="_blank"
      rel="noreferrer noopener"
      className={ThemeClassNames.common.editThisPage}>
      <IconEdit/> Propose an amendment
    </a>
  );
}

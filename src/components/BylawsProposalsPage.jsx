import React from "react";
import Layout from "@theme/Layout";
import EditThisPage from "@theme/EditThisPage";
import {BylawsPullRequests} from "./Bylaws";

export default function BylawsProposalsPage({data}) {
  return (
    <Layout title="Proposed amendments" description="Current proposed amendments to the bylaws of BlockTrans Syndicate.">
      <main className="container bylaws-proposals-page margin-vert--lg">
        <h1>Proposed amendments</h1>
        <BylawsPullRequests date={data.date}/>
        <footer className="margin-top--lg">
          <EditThisPage editUrl="https://github.com/blocktransfer/org-docs/edit/main/docs/bylaws.md"/>
        </footer>
      </main>
    </Layout>
  );
}

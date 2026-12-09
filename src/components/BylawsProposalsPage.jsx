import React from "react";
import Layout from "@theme/Layout";
import Link from "@docusaurus/Link";
import {BylawsPullRequests} from "./Bylaws";

export default function BylawsProposalsPage({data}) {
  return (
    <Layout title="Proposed amendments" description="Current proposed amendments to the bylaws of BlockTrans Syndicate.">
      <main className="container margin-vert--lg">
        <h1>Proposed amendments</h1>
        <p><Link to="/docs/bylaws">View published bylaws</Link></p>
        <BylawsPullRequests date={data.date}/>
      </main>
    </Layout>
  );
}

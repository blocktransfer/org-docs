import React, {useEffect, useState} from "react";
import Link from "@docusaurus/Link";
import requests from "./bylaws-pull-requests.cjs";

const repo = "https://github.com/blocktransfer/org-docs";

export function BylawsVersion({version, date, proposals, status}) {
  return (
    <div className="bylaws-notices">
      {status && <span className="bylaws-notice">{status}</span>}
      {version && <span className="bylaws-notice">Version {version}</span>}
      {date && <span className="bylaws-notice">Published {date}</span>}
      {proposals === "yes" && <Link className="button button--outline button--primary button--sm" to="/docs/bylaws-proposed">Proposed amendments</Link>}
    </div>
  );
}

const mergeabilityLabels = {
  mergeable: "Mergeable",
  conflicts: "Conflicts",
  unknown: "Mergeability pending",
  unavailable: "Mergeability unavailable"
};

function PullRequestStatus({pr}) {
  if (pr.status !== "Open") return null;
  return (
    <span className="bylaws-pr-status">
      {pr.draft && <span className="bylaws-notice">Draft</span>}
      <span className={"bylaws-notice bylaws-merge-" + pr.mergeability}
        title="Git mergeability against the base branch; not a determination of approval or required checks">
        {mergeabilityLabels[pr.mergeability]}
      </span>
    </span>
  );
}

export function BylawsPullRequests({date}) {
  const [state, setState] = useState({status: "loading", items: []});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({status: "loading", items: []});
    requests.loadBylawsPullRequests(fetch, date, controller.signal).then(items => {
      if (!controller.signal.aborted) setState({status: "ready", items});
    }).catch(error => {
      if (!controller.signal.aborted) setState({status: "error", items: [], message: requests.failureMessage(error)});
    });
    return () => controller.abort();
  }, [date, attempt]);
  const day = requests.releaseDay(date);
  const groups = [
    {name: "Open pull requests", status: "Open"},
    ...(day ? [{name: "Merged since " + date, status: "Merged"}] : [])
  ];
  return (
    <>
      <p>These pull requests propose changes to the <Link to="/docs/bylaws">bylaws</Link>. They do not become effective simply by being opened or merged.</p>
      <div aria-live="polite">
        {state.status === "loading" && <p>Loading bylaws pull requests…</p>}
        {state.status === "error" && (
          <div>
            <p><strong>Proposed amendments temporarily unavailable.</strong> {state.message} This does not mean there are no proposed amendments.</p>
            <div className="bylaws-notices">
              <button type="button" className="button button--outline button--primary button--sm"
                onClick={() => setAttempt(value => value + 1)}>Try again</button>
              <a className="button button--outline button--secondary button--sm"
                href={repo + "/pulls?q=" + encodeURIComponent("is:pr label:bylaws sort:created-asc")}>Browse bylaws amendments</a>
            </div>
          </div>
        )}
        {state.status === "ready" && groups.map(group => {
          const items = state.items.filter(pr => pr.status === group.status);
          return (
            <section key={group.status}>
              <h2>{group.name}</h2>
              {items.length ? <ul className="bylaws-pr-list" role="list">{items.map(pr => (
                <li key={pr.number}>
                  <a className="bylaws-notice bylaws-pr-number" href={repo + "/pull/" + pr.number}
                    aria-label={"Pull request #" + pr.number + ": " + pr.title}>#{pr.number}</a>
                  <div className="bylaws-pr-content">
                    <a href={repo + "/pull/" + pr.number}>{pr.title}</a>
                    <PullRequestStatus pr={pr}/>
                    {pr.description && <div className="bylaws-pr-description">{pr.description}</div>}
                    {pr.author && <div className="bylaws-pr-author">
                      <a href={"https://github.com/" + encodeURIComponent(pr.author)}>
                        {pr.avatar && <img className="bylaws-pr-avatar" src={pr.avatar} alt="" width={18} height={18} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={event => {event.currentTarget.hidden = true;}}/>}
                        <span>By @{pr.author}</span>
                      </a>
                    </div>}
                  </div>
                </li>
              ))}</ul> : <p>No matching pull requests.</p>}
            </section>
          );
        })}
        {!day && <p>A publication date is not configured; only open pull requests are listed.</p>}
      </div>
    </>
  );
}

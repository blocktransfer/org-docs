import Layout from "@theme/Layout";

type CSVData = {
  rawUrl: string;
  filename: string;
  title: string | null;
  header: string[];
  body: string[][];
  width: number;
};

function Cell({value}: {value: string}) {
  // React escapes all cell text. Only complete HTTP(S) URLs are clickable.
  if (/^https?:\/\/[^\s]+$/i.test(value)) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return <a href={url.href}>{value}</a>;
      }
    } catch {
      // Invalid URLs are displayed as text.
    }
  }
  return <>{value}</>;
}

export default function CSVPage({data}: {data: CSVData}) {
  const title = data.title ?? data.filename;
  return (
    <Layout title={title} description={"CSV reference: " + data.filename}>
      <main className="container margin-vert--lg">
        <h1>{title}</h1>
        <p>
          <a className="button button--primary" href={data.rawUrl} download>
            Download CSV
          </a>
        </p>
        {data.width === 0 ? <p>This CSV is empty.</p> : (
          <div className="csv-preview" role="region" aria-label={title + " table"} tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {Array.from({length: data.width}, (_, i) => (
                    <th key={i} scope="col">{data.header[i] ?? ""}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.body.map((row, i) => (
                  <tr key={i}>
                    {Array.from({length: data.width}, (_, j) => (
                      <td key={j}><Cell value={row[j] ?? ""} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </Layout>
  );
}

// Creates a workspace with a few example pages in a fresh Docmost instance, for VisualCI.
//
//   node scripts/visualci/seed.mjs <base-url> <out.json>
//
// Sets up the first workspace and its admin through the API, then creates each
// page in pages/ (HTML) in the default space. Writes the admin's credentials and
// each page's URL to <out.json> for shoot.mjs.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [base, out] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const admin = { name: "Ada Lovelace", email: "ada@example.com", password: "visualci-demo-1", workspaceName: "Acme" };
const TITLES = {
  "01-team-handbook": ["Team handbook", "📘"],
  "02-release-checklist": ["Release checklist", "🚀"],
  "03-plan-comparison": ["Plan comparison", "💳"],
  "04-on-call-rota": ["On-call rota", "📟"],
  "05-api-reference": ["API reference", "🔌"],
  "06-meeting-notes": ["Planning meeting", "🗓️", "01-team-handbook"],
};

let cookie = "";
async function api(path, body) {
  const res = await fetch(`${base}/api${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify(body ?? {}),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(json)}`);
  return json?.data ?? json;
}

await api("/auth/setup", admin);
const spaces = await api("/spaces", { limit: 10 });
const space = (spaces.items ?? spaces)[0];
console.log(`space ${space.slug}`);

const pages = [];
const ids = {};
for (const file of readdirSync(join(here, "pages")).sort()) {
  const key = file.replace(/\.html$/, "");
  const [title, icon, parent] = TITLES[key];
  const page = await api("/pages/create", {
    spaceId: space.id,
    title,
    icon,
    parentPageId: parent ? ids[parent] : undefined,
    content: readFileSync(join(here, "pages", file), "utf8"),
    format: "html",
  });
  ids[key] = page.id;
  pages.push({ name: key, path: `/s/${space.slug}/p/${page.slugId}` });
  console.log(`created ${key}: ${page.slugId}`);
}
writeFileSync(out, JSON.stringify({ email: admin.email, password: admin.password, space: space.slug, pages }, null, 2));

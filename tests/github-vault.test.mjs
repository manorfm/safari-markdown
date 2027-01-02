import test from "node:test";
import assert from "node:assert/strict";
import { githubVaultAddress, openGitHubVault } from "../extension/github-vault.js";
import { projectGitHubVaultDocument, projectGitHubVaultPage } from "../extension/github-vault-payload.js";
import { t } from "../extension/i18n.js";

const repoURL = "https://github.com/example/notes";
const commit = "a1".repeat(20);
const branch = "work/field";
const scope = "Field Notes";
const catalog = {
  owner: "Example",
  repo: "Notes",
  ref: branch,
  commit,
  path: scope,
  items: [{ path: scope + "/Read first.md", directory: false },
    { path: scope + "/2026", directory: true }],
};
const good = (data) => ({ ok: true, text: JSON.stringify(data), contentType: "application/json" });

test("accepts GitHub repositories and tree scopes with slash branches", () => {
  assert.deepEqual(githubVaultAddress(repoURL + "/").segments, []);
  const tree = githubVaultAddress(repoURL + "/tree/work/field/Field%20Notes");
  assert.deepEqual(tree.segments, ["work", "field", "Field Notes"]);
  for (const address of [
    "http://github.com/example/notes", "https://github.com.evil.test/example/notes",
    "https://github.com@other.test/example/notes", "https://github.com:443/example/notes",
    "https://github.com/settings/profile", repoURL + "/blob/main/a.md", repoURL + "?data=other",
    repoURL + "/tree/work//notes", repoURL + "/tree/work/%2e%2e", repoURL + "/tree/work%2fother",
    repoURL + "/tree/work/%255c", repoURL + "/tree/work/%ZZ",
  ]) assert.equal(githubVaultAddress(address), null, address);
});

test("lists recursive Markdown paths in the selected scope and reads a single note by commit", async () => {
  const tree = repoURL + "/tree/" + branch + "/Field%20Notes";
  const recursive = repoURL + "/tree-list/" + commit;
  const blob = repoURL + "/blob/" + commit + "/Field%20Notes/2026/Meeting%20%231.md";
  const calls = [];
  const paths = [
    ...Array.from({ length: 6_000 }, (_, i) => scope + "/2026/" + i + ".markdown"),
    scope + "/2026/Meeting #1.md",
    scope + "/.github/hidden.md",
    scope + "/../sibling.md",
    scope + "/photo.png",
    "Field Notes Extra/Outside.md",
  ];
  const vault = await openGitHubVault(tree, {
    async request(url) {
      calls.push(url);
      if (url === tree) return good(catalog);
      if (url === recursive) return good({ paths });
      assert.equal(url, blob);
      return good({ ...catalog, path: scope + "/2026/Meeting #1.md", lines: ["# Meeting", "Text", ""] });
    },
  });
  assert.equal(vault.name, scope);
  assert.equal(vault.root, repoURL + "/blob/" + branch + "/Field%20Notes/");
  assert.deepEqual(calls, [tree, recursive]);
  assert.equal(vault.notes.length, 6001);
  assert.equal(vault.partial, false);
  await assert.rejects(vault.read("../sibling.md"), { message: t("vaultRemoteNoteNotIndexed") });
  assert.equal(await vault.read("2026/Meeting #1.md"), "# Meeting\nText\n");
  assert.deepEqual(calls, [tree, recursive, blob]);
});

test("indicates fallback to the current directory without following anonymous subtrees", async () => {
  const attempts = [];
  const vault = await openGitHubVault(repoURL, {
    async request(url) {
      attempts.push(url);
      if (url !== repoURL) return { ok: false, status: 404 };
      return good({ ...catalog, path: "/", items: [
        { path: "Guide.md", directory: false },
        { path: "Notes", directory: true },
        { path: "Notes/Nested.md", directory: false },
      ] });
    },
  });
  assert.equal(vault.partial, true);
  assert.deepEqual(vault.notes, [{ path: "Guide.md", title: "Guide" }]);
  assert.deepEqual(attempts, [repoURL, repoURL + "/tree-list/" + commit]);
  await assert.rejects(openGitHubVault(repoURL, {
    async request(url) {
      return url === repoURL
        ? good({ ...catalog, path: "/", items: [{ path: "Notes", directory: true }] })
        : { ok: false, reason: "unsupported" };
    },
  }), { message: t("vaultGitHubSubfolder") });
});

test("surfaces a blocked repository tab and does not swallow cancellation", async () => {
  await assert.rejects(openGitHubVault(repoURL, {
    request: async () => ({ ok: false, reason: "forbidden" }),
  }), { message: t("vaultGitHubOpenTab") });
  const controller = new AbortController();
  await assert.rejects(openGitHubVault(repoURL, {
    signal: controller.signal,
    async request(url) {
      if (url === repoURL) return good({ ...catalog, path: "/" });
      controller.abort();
      controller.signal.throwIfAborted();
    },
  }), { name: "AbortError" });
});

test("projects only repository fields from embedded GitHub pages", () => {
  const makeOwner = (payload) => ({
    createElement(name) {
      assert.equal(name, "template");
      return { content: { querySelector(selector) {
        assert.match(selector, /\.embeddedData/);
        return { textContent: JSON.stringify({ payload }) };
      } } };
    },
  });
  const layout = {
    repo: { ownerLogin: "Example", name: "Notes", permissions: "secret" },
    refInfo: { name: branch, currentOid: commit },
    csrf_tokens: { upload: "secret" },
    currentUser: { account: "secret" },
  };
  const owner = makeOwner({
    codeViewLayoutRoute: layout,
    codeViewTreeRoute: { path: scope, tree: { totalCount: 1, items: [
      { path: scope + "/Guide.md", contentType: "file", token: "secret" },
    ] } },
    csrf_tokens: { invitation: "secret" },
  });
  assert.deepEqual(projectGitHubVaultPage("catalog", "<html>", owner), {
    owner: "Example", repo: "Notes", ref: branch, commit, path: scope, partial: false,
    items: [{ path: scope + "/Guide.md", directory: false }],
  });
  const blob = makeOwner({
    codeViewLayoutRoute: layout,
    codeViewBlobLayoutRoute: { path: scope + "/Guide.md", blob: {
      headerInfo: { mode: "file", lineInfo: { truncatedLoc: "2" } },
      rawBlobUrl: "https://github.com/secret",
    } },
    "codeViewBlobLayoutRoute.StyledBlob": { rawLines: ["# Guide"], stylingDirectives: "secret" },
  });
  assert.deepEqual(projectGitHubVaultPage("note", "<html>", blob), {
    owner: "Example", repo: "Notes", commit, path: scope + "/Guide.md",
    truncated: false, ref: branch, lines: ["# Guide"],
  });
  assert.deepEqual(projectGitHubVaultPage("paths", '{"paths":["Guide.md"],"token":"secret"}'), {
    paths: ["Guide.md"], partial: false,
  });
});

const dom = ({ payloads = [], rows = [] } = {}) => ({
  querySelector: () => null,
  querySelectorAll(selector) {
    return selector.includes("embeddedData")
      ? payloads.map((payload) => ({ textContent: JSON.stringify({ payload }) }))
      : rows.map((href) => ({ getAttribute: () => href }));
  },
});

test("uses a partial catalog payload to load the tree even when GitHub defers directory items", async () => {
  const treeUrl = repoURL + "/tree/" + branch + "/Field%20Notes";
  const source = dom({
    payloads: [
      { repo: { owner: "Example", name: "Notes" }, ref: "other", items: [] },
      { path: scope, repository: { nameWithOwner: "Example/Notes" }, refInfo: { name: branch, oid: commit } },
    ],
  });
  const projected = projectGitHubVaultDocument("catalog", source, treeUrl);
  assert.equal(projected.commit, commit);
  assert.equal(projected.items, null);
  const calls = [];
  const opened = await openGitHubVault(treeUrl, {
    async request(url) {
      calls.push(url);
      return url === treeUrl ? good(projected) : good({ paths: [scope + "/nested/Intro.md"] });
    },
  });
  assert.equal(opened.notes[0].path, "nested/Intro.md");
  assert.deepEqual(calls, [treeUrl, repoURL + "/tree-list/" + commit]);
});

test("uses verified GitHub file rows when structured content and commit are unavailable", async () => {
  const page = dom({ rows: [
    "/example/notes/blob/work/field/Guide.md",
    "/example/notes/tree/work/field/folder/deeper",
    "/unrelated/notes/blob/main/Other.md",
    "https://other.test/example/notes/blob/work/field/Foreign.md",
    "/example/notes/blob/work/field/Guide.md?raw=true",
  ] });
  const projected = projectGitHubVaultDocument("catalog", page, repoURL);
  assert.equal(projected.ref, branch);
  assert.equal(projected.commit, null);
  assert.deepEqual(projected.items, [
    { path: "Guide.md", directory: false },
    { path: "folder/deeper", directory: true },
  ]);
  const calls = [];
  const opened = await openGitHubVault(repoURL, {
    async request(url) {
      calls.push(url);
      if (url === repoURL) return good(projected);
      const source = JSON.stringify({ payload: { path: "Guide.md", rawLines: ["Raw guide"] } });
      return good(projectGitHubVaultPage("note", source, null, url));
    },
  });
  assert.equal(opened.partial, true);
  assert.equal(await opened.read("Guide.md"), "Raw guide");
  assert.deepEqual(calls, [repoURL, repoURL + "/blob/" + branch + "/Guide.md"]);
});

test("distinguishes unsupported catalog, unavailable tree and unavailable note payload", async () => {
  await assert.rejects(openGitHubVault(repoURL, {
    request: async () => ({ ok: false, reason: "unsupported", detail: "response-type" }),
  }), { code: "GH-CATALOG-TYPE" });
  await assert.rejects(openGitHubVault(repoURL, {
    async request(url) {
      return url === repoURL ? good({ ...catalog, path: "/", items: null }) :
        { ok: false, status: 404 };
    },
  }), { code: "GH-TREE" });
  const opened = await openGitHubVault(repoURL, {
    async request(url) {
      if (url === repoURL) return good({ ...catalog, path: "/", items: [] });
      if (url.includes("/tree-list/")) return good({ paths: ["Guide.md"] });
      return { ok: false, reason: "unsupported", detail: "payload" };
    },
  });
  await assert.rejects(opened.read("Guide.md"), { code: "GH-NOTE" });
});

test("opens the explicit default branch once when the repository page only identifies its ref", async () => {
  const projected = projectGitHubVaultPage("catalog", JSON.stringify({ payload: {
    codeViewLayoutRoute: { repo: { ownerLogin: "Example", name: "Notes", defaultBranch: branch } },
  } }), null, repoURL);
  assert.equal(projected.ref, branch);
  assert.equal(projected.items, null);
  const calls = [];
  const opened = await openGitHubVault(repoURL, {
    async request(url) {
      calls.push(url);
      if (url === repoURL) return good(projected);
      if (url.endsWith("/tree/" + branch)) return good({ ...catalog, path: "/", items: null });
      return good({ paths: ["Nested/Guide.md"] });
    },
  });
  assert.equal(opened.notes[0].path, "Nested/Guide.md");
  assert.deepEqual(calls, [repoURL, repoURL + "/tree/" + branch, repoURL + "/tree-list/" + commit]);
});

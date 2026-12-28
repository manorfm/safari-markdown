// Fixture descartável de teste, não um helper para abrir arquivos do usuário.
import { createServer } from "node:http";
import { createServer as secureServer } from "node:https";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

export async function startNavigationFixtures(
  root,
  { tls = null, port = 0, onResponse = () => {} } = {},
) {
  const paths = [
    "README.md",
    "docs/guia.md",
    "referencia.md",
    "docs/ação e espaços.md",
    "pagina.html",
    "comum.txt",
  ];
  const files = new Map(
    await Promise.all(
      paths.map(async (path) => ["/" + path, await readFile(join(root, path))]),
    ),
  );
  const sample = files.get("/README.md").toString();
  files.set("/sem-extensao", Buffer.from(sample));
  files.set(
    "/formatado.md",
    Buffer.from(
      '<!doctype html><meta charset="utf-8"><h1>Documentos navegáveis</h1><p><a href="docs/guia.md">Guia</a></p><p><a href="docs/ação%20e%20espaços.md">Espaços e acentos</a></p><p><a href="pagina.html">HTML</a> · <a href="comum.txt">Texto comum</a></p>',
    ),
  );
  files.set(
    "/pre-exemplo.md",
    Buffer.from(
      '<!doctype html><meta charset="utf-8"><pre>' +
        sample.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</pre>",
    ),
  );
  files.set(
    "/ambiguo.md",
    Buffer.from("# Comentário isolado\n\nUma frase sem outra estrutura.\n"),
  );
  files.set(
    "/comum.md",
    Buffer.from("Texto comum, mesmo com sufixo Markdown.\n"),
  );
  let base;
  const handle = (req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, "http://fixture").pathname);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405);
      res.end();
      return;
    }
    let bytes = files.get(path);
    if (path === "/absolute.md")
      bytes = Buffer.from(
        `# Absolutos\n\n[Absoluto](${base}/README.md)\n\n[Perigoso](javascript:alert(1))\n`,
      );
    if (path === "/download") bytes = files.get("/README.md");
    // Only this closed fixture list is served, never arbitrary paths or symlinks.
    if (!bytes) {
      res.writeHead(404);
      res.end();
      return;
    }
    onResponse({
      url: base + new URL(req.url, base).pathname,
      method: req.method,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Type",
      path.endsWith(".html") ||
        path === "/formatado.md" ||
        path === "/pre-exemplo.md"
        ? "text/html; charset=utf-8"
        : "text/plain; charset=utf-8",
    );
    if (path === "/download")
      res.setHeader("Content-Disposition", 'attachment; filename="README.md"');
    res.end(req.method === "HEAD" ? undefined : bytes);
  };
  const server = tls ? secureServer(tls, handle) : createServer(handle);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  base = `${tls ? "https" : "http"}://127.0.0.1:${server.address().port}`;
  return { server, base, files };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const root = dirname(fileURLToPath(import.meta.url));
  if (Boolean(process.env.FIXTURE_CERT) !== Boolean(process.env.FIXTURE_KEY))
    throw new Error("FIXTURE_CERT e FIXTURE_KEY devem ser fornecidos juntos.");
  const tls =
    process.env.FIXTURE_CERT && process.env.FIXTURE_KEY
      ? {
          cert: await readFile(process.env.FIXTURE_CERT),
          key: await readFile(process.env.FIXTURE_KEY),
        }
      : null;
  const { base } = await startNavigationFixtures(join(root, "exemplos"), {
    port: Number(process.env.PORT || 8765),
    tls,
  });
  console.log(
    `Fixture de teste: ${base}/README.md\nEncerre com Ctrl+C. Não abre nem redireciona file://.`,
  );
}

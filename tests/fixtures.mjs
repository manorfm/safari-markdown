import { createServer } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { pathToFileURL } from "node:url";
export const source =
  '# Ensaio Markdown\n\nAção 😀 漢字.\n\n```js\nconst ação = "😀";\n```\n\n| Nome | Valor |\n| --- | ---: |\n| Local | 42 |\n\n![externa](https://example.invalid/blocked.png)\n\n<script>globalThis.pwned=1</script>\n';

export async function startFixtures(port = 0, tls = null) {
  const handle = (req, res) => {
    const route = req.url.split("?")[0];
    if (route === "/formatted") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        "<!doctype html><h1>Página formatada</h1><p>Somente por comando.</p>",
      );
      return;
    }
    if (route === "/plain") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Apenas texto comum.");
      return;
    }
    if (route === "/download") {
      res.setHeader("Content-Disposition", 'attachment; filename="ensaio.md"');
      res.setHeader("Content-Type", "text/markdown");
      res.end(source);
      return;
    }
    if (route === "/wrong.md") {
      res.setHeader("Content-Type", "text/plain; charset=windows-1252");
      res.end("# a\u00e7\u00e3o\n\n```txt\na\u00e7\u00e3o\n```");
      return;
    }
    if (route === "/literal.md") {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("# aÃ§Ã£o\n\n```txt\naÃ§Ã£o\n```");
      return;
    }
    if (route === "/legacy.md") {
      res.setHeader("Content-Type", "text/plain; charset=windows-1252");
      res.end(Buffer.from("# ação\n\n```txt\nação\n```", "latin1"));
      return;
    }
    if (route === "/mime")
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    else res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(source);
  };
  const server = tls ? createSecureServer(tls, handle) : createServer(handle);
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const base =
    (tls ? "https" : "http") + "://127.0.0.1:" + server.address().port;

  return { server, base };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { base } = await startFixtures(Number(process.env.PORT || 8765));
  console.log("Fixtures locais: " + base + " — encerre com Ctrl+C");
}

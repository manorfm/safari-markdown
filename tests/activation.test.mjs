import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { uiMessages } from "../extension/locale-ui.js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(process.env.EXT_DIR || "extension");
const code = await readFile(resolve(root, "popup.js"), "utf8");
for (const [state, expected] of [
  [{ executed: true, automatic: "failed" }, /AUTO_FAILED/],
  [{ executed: true, automatic: "rendered" }, /AUTO_RENDERED/],
  [{ executed: true, automatic: "ineligible" }, /AUTO_INELIGIBLE/],
  [{ executed: true, automatic: "pending" }, /AUTO_PENDING/],
  [null, /SCRIPT_UNCONFIRMED/],
  [{ executed: true, automatic: "private/path" }, /SCRIPT_UNCONFIRMED/],
  ["rejected", /SCRIPT_UNCONFIRMED/],
])
  test(
    "consulta não injetora de ativação: " + JSON.stringify(state),
    async () => {
      const elements = Object.fromEntries(
        [
          "page",
          "selection",
          "reader",
          "status",
          "activation",
          "activation-status",
        ].map((id) => [id, { textContent: "" }]),
      );
      const calls = [];
      const forbidden = () => {
        throw new Error("forbidden side effect");
      };
      vm.runInNewContext(code.replace(/^import[^\n]+\n/gm, ""), {
        t: (key) => uiMessages.pt[key],
        URL,
        window: { close: forbidden },
        document: { getElementById: (id) => elements[id] },
        browser: {
          tabs: {
            query: async () => [{ id: 7 }],
            sendMessage: async (id, message) => {
              calls.push({ id, message });
              if (state === "rejected") throw new Error("private/path");
              return state;
            },
            create: forbidden,
          },
          scripting: { executeScript: forbidden },
        },
      });
      assert.equal(
        typeof elements.activation.onclick,
        "function",
        "popup must offer a non-injecting activation check",
      );
      assert.equal(calls.length, 0);
      await elements.activation.onclick();
      assert.match(elements["activation-status"].textContent, expected);
      assert.ok(
        !elements["activation-status"].textContent.includes("private/path"),
      );
      assert.equal(calls.length, 1);
      assert.equal(calls[0].message.type, "reader-state");
      assert.equal(calls[0].id, 7);
    },
  );

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeBudget,
  plan,
  realComplete,
  runAgenticLoop,
  safeCalc,
  verify,
  type LoopSnapshot,
} from "./aarop.ts";

function drain(objective: string, opts: Parameters<typeof runAgenticLoop>[1] = {}) {
  let last: LoopSnapshot | undefined;
  for (const snap of runAgenticLoop(objective, opts)) last = snap;
  return last!;
}

describe("safeCalc", () => {
  it("evaluates a charset-allowed expression", () => {
    assert.equal(safeCalc("21*2 + 8"), 50);
    assert.equal(safeCalc("(15 + 5) * 3"), 60);
    assert.equal(safeCalc("-2.5 * 4 + 1"), -9);
    assert.equal(safeCalc("2*-3 + 10/4"), -3.5);
  });

  it("rejects unsafe expressions", () => {
    assert.throws(() => safeCalc("__import__('os')"), /unsafe expression/);
    assert.throws(() => safeCalc("process.exit(1)"), /unsafe expression/);
    assert.throws(() => safeCalc(""), /unsafe expression/);
    assert.throws(() => safeCalc("1e3"), /unsafe expression/);
    assert.throws(() => safeCalc("2(3)"), /unsafe expression/);
    assert.throws(() => safeCalc("(1+2"), /unbalanced parentheses/);
  });

  it("rejects division by zero and oversized results", () => {
    assert.throws(() => safeCalc("1/0"), /division by zero/);
    assert.throws(() => safeCalc("9".repeat(120)), /result too large|unsafe expression/);
  });
});

describe("normalizeBudget", () => {
  it("replaces invalid budget values with safe defaults", () => {
    assert.deepEqual(normalizeBudget({ maxSteps: -1, maxCostUsd: Number.NaN, maxSeconds: 0 }), {
      maxSteps: 8,
      maxCostUsd: 0.5,
      maxSeconds: 0,
    });
  });
});

describe("plan", () => {
  it("builds a calculator task for math objectives", () => {
    const { tasks } = plan("calculate 21*2 + 8");
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].tool, "calculator");
    assert.equal(tasks[0].agent, "coder");
  });

  it("fans out research + synthesize for multi-agent objectives", () => {
    const { tasks } = plan("research the agentic loop and rag and explain");
    assert.ok(tasks.some((t) => t.tool === "kb_lookup" && t.agent === "researcher"));
    assert.ok(tasks.some((t) => t.tool === "synthesize" && t.agent === "analyst"));
  });
});

describe("verify", () => {
  it("rejects empty work", () => {
    const v = verify([]);
    assert.equal(v.accepted, false);
    assert.equal(v.reason, "no work produced");
  });

  it("rejects tool errors", () => {
    const v = verify([
      {
        task: { tool: "calculator", agent: "coder", args: {}, label: "x" },
        result: { error: "boom" },
        attempts: 1,
      },
    ]);
    assert.equal(v.accepted, false);
    assert.equal(v.reason, "boom");
  });
});

describe("runAgenticLoop", () => {
  it("completes a calculation and commits a result", () => {
    const snap = drain("calculate 21*2 + 8");
    assert.equal(snap.phase, "done");
    assert.equal(snap.result, "50");
    assert.ok(snap.confidence >= 0.6);
    assert.ok(snap.history.some((h) => h.to === "reflect"));
  });

  it("escalates when the circuit breaker trips", () => {
    const snap = drain("calculate 42 / 6", { injectFailure: true });
    assert.equal(snap.phase, "escalated");
    assert.equal(snap.result, null);
  });

  it("escalates when the step budget is exhausted", () => {
    const snap = drain("research rag and temporal and vllm", {
      budget: { maxSteps: 1, maxCostUsd: 0.5, maxSeconds: 30 },
    });
    assert.equal(snap.phase, "escalated");
  });

  it("advances through every planned task before synthesizing", () => {
    const snap = drain("research the agentic loop and rag and explain");
    assert.equal(snap.phase, "done");
    assert.equal(snap.plan.length, 3);
    assert.equal(snap.completed.length, 3);
    assert.deepEqual(
      snap.completed.map((c) => c.task.tool),
      ["kb_lookup", "kb_lookup", "synthesize"],
    );
    assert.match(snap.result ?? "", /Perceive/);
    assert.match(snap.result ?? "", /Retrieval-Augmented/);
  });

  it("yields isolated snapshots that cannot mutate the run", () => {
    const snapshots = [...runAgenticLoop("calculate 2+2")];
    snapshots[0].events.push({ ts: 0, event: "tampered" });
    snapshots[0].plan.push({ tool: "x", agent: "coder", args: {}, label: "x" });
    const final = snapshots[snapshots.length - 1];
    assert.equal(final.phase, "done");
    assert.ok(!final.events.some((e) => e.event === "tampered"));
  });
});

describe("realComplete", () => {
  it("parses a valid provider response and sends a bounded request", async () => {
    const originalFetch = globalThis.fetch;
    let seenUrl = "";
    let seenInit: RequestInit | undefined;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(url);
      seenInit = init;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: " narration " } }], usage: { total_tokens: 100 } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;
    try {
      const out = await realComplete("summarize", " sk-test ");
      assert.equal(out.text, "narration");
      assert.equal(seenUrl, "https://api.openai.com/v1/chat/completions");
      assert.equal(new Headers(seenInit?.headers).get("authorization"), "Bearer sk-test");
      assert.ok(seenInit?.signal);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("rejects missing keys and non-OK responses without leaking the key", async () => {
    await assert.rejects(() => realComplete("hi", "   "), /API key required/);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response("provider secret details", { status: 401 })) as typeof fetch;
    try {
      await assert.rejects(
        () => realComplete("hi", "sk-secret"),
        (err: Error) => err.message === "LLM error 401" && !err.message.includes("sk-secret"),
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

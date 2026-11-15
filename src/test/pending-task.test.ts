import { describe, expect, it, vi } from "vitest";
import { runPendingTask } from "@/lib/pending-task";

describe("pending user tasks", () => {
  it("shares a still-running tool request when a page is revisited", async () => {
    let finish: (value: number) => void = () => {};
    const run = vi.fn(() => new Promise<number>((resolve) => { finish = resolve; }));
    const first = runPendingTask("trade:quote-test", run);
    const second = runPendingTask("trade:quote-test", run);
    await Promise.resolve();
    expect(first).toBe(second); expect(run).toHaveBeenCalledTimes(1);
    finish(73); expect(await second).toBe(73);
    expect(await runPendingTask("trade:quote-test", async () => 81)).toBe(81);
  });
  it("keeps different certification submissions independent", async () => {
    expect(await runPendingTask("artifact:nego-test", async () => 75)).toBe(75);
    expect(await runPendingTask("artifact:full-test", async () => 91)).toBe(91);
  });
});
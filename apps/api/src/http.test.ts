import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import express from "express";
import { z } from "zod";
import { asyncRoute, errorHandler } from "./http.js";

describe("async route errors", () => {
  let baseUrl = "";
  let close: () => void = () => {};

  before(async () => {
    const app = express();
    app.use(express.json());
    app.get("/boom", asyncRoute(async () => {
      throw new Error("database offline");
    }));
    app.post("/zod", asyncRoute(async (req, res) => {
      res.json(z.object({ n: z.number() }).parse(req.body));
    }));
    app.use(errorHandler);
    await new Promise<void>((resolve) => {
      const server = app.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        close = () => server.close();
        resolve();
      });
    });
  });

  after(() => close());

  it("turns a rejected handler into a 500 instead of crashing", async () => {
    const original = console.error;
    console.error = () => {};
    try {
      const res = await fetch(`${baseUrl}/boom`);
      assert.equal(res.status, 500);
      assert.deepEqual(await res.json(), { error: "Something went wrong" });
    } finally {
      console.error = original;
    }
  });

  it("returns 400 for validation errors and malformed JSON", async () => {
    const post = (body: string) =>
      fetch(`${baseUrl}/zod`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
    assert.equal((await post('{"n":"one"}')).status, 400);
    assert.equal((await post("{bad")).status, 400);
    assert.equal((await post('{"n":1}')).status, 200);
  });
});

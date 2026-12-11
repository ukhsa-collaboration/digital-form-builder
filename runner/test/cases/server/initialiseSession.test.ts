import * as Code from "@hapi/code";
import * as Lab from "@hapi/lab";
import createServer from "src/server";

const { expect } = Code;
const lab = Lab.script();
exports.lab = lab;
const { after, before, suite, test } = lab;

suite("initialiseSession plugin", () => {
  let server;

  before(async () => {
    server = await createServer({
      formFileName: "basic-v0.json",
      formFilePath: __dirname,
    });
    await server.start();
  });

  after(async () => {
    await server.stop();
  });

  // server.info.uri uses the machine hostname, which may not resolve locally
  const url = (path: string) => `http://localhost:${server.info.port}${path}`;

  test("POST /session/{formId} is not registered", async () => {
    const res = await fetch(url("/session/basic-v0"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        options: { callbackUrl: "https://not-on-safelist.invalid" },
        questions: [],
      }),
    });

    expect(res.status).to.equal(404);
  });

  test("POST /session/{formId} with a file upload returns 404", async () => {
    const form = new FormData();
    form.append(
      "file1",
      new Blob(["an image.."], { type: "image/png" }),
      "file.png"
    );

    const res = await fetch(url("/session/basic-v0"), {
      method: "POST",
      body: form,
    });

    expect(res.status).to.equal(404);
  });

  test("GET /session/{token} is not registered", async () => {
    const res = await fetch(url("/session/eyJhbGciOiJIUzUxMiJ9.e30.sig"));

    expect(res.status).to.equal(404);
  });

  test("POST /session/keep-alive still works", async () => {
    const res = await fetch(url("/session/keep-alive"), { method: "POST" });

    expect(res.status).to.equal(204);
  });
});

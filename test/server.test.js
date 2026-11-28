import assert from "node:assert/strict";
import test from "node:test";
import { IDENTIFY_URL } from "../docs/app.js";
import { HOST, createAppServer } from "../server.js";

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, HOST, () => resolve(server.address()));
  });
}

test("identify proxy forwards the image to Cloud Run", async () => {
  const image = Buffer.from("image-bytes");
  let forwarded;
  const server = createAppServer({
    async fetchImpl(url, init) {
      forwarded = { url, contentType: init.headers["content-type"], body: Buffer.from(init.body) };
      return new Response(JSON.stringify({ foods: [], calories: 0 }), {
        status: 422,
        headers: { "content-type": "application/json" },
      });
    },
  });
  const address = await listen(server);

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/identify`, {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=abc" },
      body: image,
    });

    assert.equal(response.status, 422);
    assert.equal(forwarded.url, IDENTIFY_URL);
    assert.equal(forwarded.contentType, "multipart/form-data; boundary=abc");
    assert.deepEqual(forwarded.body, image);
    assert.deepEqual(await response.json(), { foods: [], calories: 0 });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("server binds to all local network interfaces", () => {
  assert.equal(HOST, "0.0.0.0");
});

test("server serves the camera page", async () => {
  const server = createAppServer();
  const address = await listen(server);

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /text\/html/);
    assert.match(html, /id="open-camera"/);
    assert.match(html, /capture="environment"/);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

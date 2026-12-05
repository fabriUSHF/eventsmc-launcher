import assert from "node:assert/strict";
import { createPrivateKey, createVerify, generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { createInstallationToken } from "../netlify/lib/github.mjs";

test("GitHub App token signing accepts common Netlify private-key encodings", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const derPkcs1 = createPrivateKey(privateKey).export({
    type: "pkcs1",
    format: "der",
  });
  const encodings = [
    privateKey,
    privateKey.replace(/\n/g, "\\n"),
    privateKey.replace(/\n/g, " "),
    Buffer.from(privateKey).toString("base64"),
    derPkcs1.toString("base64"),
  ];
  const names = [
    "PEM",
    "escaped-newline PEM",
    "space-separated PEM",
    "base64 PEM",
    "base64 DER",
  ];
  const originalFetch = globalThis.fetch;
  const previous = {
    appId: process.env.GITHUB_APP_ID,
    installationId: process.env.GITHUB_APP_INSTALLATION_ID,
    privateKey: process.env.GITHUB_APP_PRIVATE_KEY,
  };
  process.env.GITHUB_APP_ID = "12345";
  process.env.GITHUB_APP_INSTALLATION_ID = "67890";

  try {
    for (let index = 0; index < encodings.length; index += 1) {
      process.env.GITHUB_APP_PRIVATE_KEY = encodings[index];
      let jwt = "";
      globalThis.fetch = async (_url, init) => {
        jwt = init.headers.Authorization.replace("Bearer ", "");
        return Response.json({ token: "temporary-token" });
      };

      assert.equal(await createInstallationToken(), "temporary-token", names[index]);
      const [header, payload, signature] = jwt.split(".");
      const verifier = createVerify("RSA-SHA256");
      verifier.update(`${header}.${payload}`);
      verifier.end();
      assert.equal(
        verifier.verify(publicKey, signature, "base64url"),
        true,
        `JWT signature should verify for ${names[index]}`,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.appId === undefined) delete process.env.GITHUB_APP_ID;
    else process.env.GITHUB_APP_ID = previous.appId;
    if (previous.installationId === undefined) {
      delete process.env.GITHUB_APP_INSTALLATION_ID;
    } else {
      process.env.GITHUB_APP_INSTALLATION_ID = previous.installationId;
    }
    if (previous.privateKey === undefined) delete process.env.GITHUB_APP_PRIVATE_KEY;
    else process.env.GITHUB_APP_PRIVATE_KEY = previous.privateKey;
  }
});

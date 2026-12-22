// Minimal stand-in for the document upload API, used only by the smoke tests.
const http = require("http");
const crypto = require("crypto");

const SECURE_HMAC_KEY = "smoke-test-hmac-key";

// Mirrors how the real API verifies the headers sent for forms using fileUploadHmacSharedKey
const hasValidHmac = (headers) => {
  const requestId = headers["x-request-id"];
  const time = headers["x-hmac-time"];
  const signature = headers["x-hmac-signature"];
  if (!requestId || !time || !signature) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", SECURE_HMAC_KEY)
    .update(requestId + time)
    .digest("hex");
  return signature === expected;
};

http
  .createServer((req, res) => {
    const secure = req.url === "/secure/v1/files";
    if (req.method !== "POST" || (req.url !== "/v1/files" && !secure)) {
      res.writeHead(404).end();
      return;
    }

    if (secure && !hasValidHmac(req.headers)) {
      req.resume();
      res.writeHead(401).end();
      return;
    }

    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("latin1");
      const failsOcr = body.includes('filename="fails-ocr.png"');
      res.writeHead(201, {
        Location: "https://document-upload-endpoint",
        "Content-Type": "text/plain",
      });
      res.end(failsOcr ? "imageQualityWarning" : "");
    });
  })
  .listen(9000, () => console.log("upload api stub listening on 9000"));

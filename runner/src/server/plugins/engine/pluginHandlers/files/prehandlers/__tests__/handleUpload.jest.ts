import { handleUpload } from "../handleUpload";
import { HapiRequest, HapiResponseToolkit } from "server/types";

const buildRequest = () =>
  ({
    params: { id: "my-form" },
    pre: { files: [["file1", []]], validFiles: [["file1", []]] },
    server: { logger: { error: jest.fn(), info: jest.fn(), warn: jest.fn() } },
    service: {
      getServices: () => ({
        cacheService: { getState: async () => ({}) },
        uploadService: { getLoggerIdentifier: jest.fn() },
      }),
    },
  } as unknown as HapiRequest);

test("it rejects file uploads when the form has no documentUploadApiUrl", async () => {
  const h = { continue: Symbol("continue") } as unknown as HapiResponseToolkit;

  await expect(handleUpload(buildRequest(), h, {})).rejects.toThrow(
    "documentUploadApiUrl"
  );
});

test("it skips uploading when there are no files", async () => {
  const request = buildRequest();
  request.pre.files = undefined;
  const h = { continue: Symbol("continue") } as unknown as HapiResponseToolkit;

  await expect(handleUpload(request, h, {})).resolves.toBe(h.continue);
});

test("it does not require an upload url when no valid files are present", async () => {
  const request = buildRequest();
  request.pre.validFiles = [];
  const h = { continue: Symbol("continue") } as unknown as HapiResponseToolkit;

  await expect(handleUpload(request, h, {})).resolves.toBe(h.continue);
});

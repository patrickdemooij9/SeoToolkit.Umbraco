/**
 * Jest Global Setup for MSW
 *
 * Loaded by Jest's setupFilesAfterEnv. Starts MSW for every unit test, so the
 * tools run against the in-memory SeoToolkit API in handlers.ts and store.ts.
 * Requests no handler matches fail the test.
 */

import { setupMswServer } from "@umbraco-cms/mcp-server-sdk/testing";
import { server } from "./server.js";
import { resetStore } from "./store.js";

setupMswServer(server, resetStore);

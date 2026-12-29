import { wireEventBridge } from "./events.ts";
import { registerPromptInterceptor } from "./interceptor.ts";
import { host } from "./runtime.ts";
import { SpindleMapService } from "./service.ts";

const service = new SpindleMapService();

// Interceptor and event subscriptions are registered immediately. The
// frontend's setup always asks for state, which seeds the in-memory cache used
// by the read-only prompt interceptor.
registerPromptInterceptor(service);
host().onFrontendMessage((payload, userId, frontendSessionId) => {
  service.setLastUser(userId);
  void service.handleRequest(userId, payload, frontendSessionId);
});
wireEventBridge(service);

host().log.info("Spindle Map Phase 3 backend loaded (scoped routing, fork remap, dry-run diagnostics and library tools).");

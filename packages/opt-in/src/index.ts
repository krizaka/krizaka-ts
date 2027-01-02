export { isMailable, normalizeEmail } from "./email";
export { LINK_REFUSAL, type LinkRefusal } from "./link";
export { memoryOptInStore } from "./memory";
export {
  type ConfirmResult,
  createOptIn,
  type JoinRequest,
  type LeaveResult,
  type OptIn,
  type OptInOptions,
  OTHER_SOURCE,
  REFUSAL,
  type Refusal,
  type RequestResult,
} from "./opt-in";
export { dbOptInStore } from "./persistence";
export * from "./port";

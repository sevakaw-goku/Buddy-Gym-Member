import { invitationHandler } from '../server/http.ts';
import { applicationOrigin, service } from '../server/runtime.ts';
// Cold-start diagnostics only: no environment values, identity or credential data.
console.info(
  '[BUDDY API runtime]',
  JSON.stringify({
    node: process.version,
    requireModule: process.features.require_module,
  }),
);
export default invitationHandler(service, applicationOrigin);

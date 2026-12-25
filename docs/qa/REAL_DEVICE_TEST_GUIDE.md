# Real-device test guide (Android / iOS)

No physical device, camera, GPS chip, or mobile browser automation was
available. Desktop browser tests with simulated geolocation and mocked camera
are **not** a substitute for this checklist.

## Permissions

- [ ] Fresh install: camera permission prompt appears only after the employee
      taps the scan button; denial shows the localized manual fallback.
- [ ] GPS permission prompt appears only after tapping "Keldim"/"Ketdim";
      denial shows a clear error and no attendance event is created.
- [ ] Permission revoked in OS settings while the app is open → next action
      fails safely, no crash, no stale frame reused.

## Face Liveness (when AWS is configured)

- [ ] REAL selfie → `VERIFIED` result and manual-review state as designed.
- [ ] Printed photo / screen replay / wrong person → no `VERIFIED`.
- [ ] Interrupted session, airplane mode, app backgrounded → new session
      required, no reusable frame.
- [ ] Front/back camera, low light, glasses, accessibility settings.

## GPS / geofence

- [ ] Check-in and check-out inside the branch geofence → `VERIFIED_INSIDE`.
- [ ] Outside the geofence → manual review, not silently accepted.
- [ ] Accuracy threshold boundary (just below / at / above max accuracy).
- [ ] Location spoofing / mocked provider → handled by server-side distance.
- [ ] Internet dropped after coordinates are captured → bounded retry, no
      duplicate event on reconnect (idempotency key).

## Resilience

- [ ] Airplane mode during submit → queued/failed clearly; retry uses the same
      idempotency key and does not create a second record.
- [ ] Server 500 / timeout → error state, user can retry.
- [ ] App killed and reopened → session restored via refresh token, no raw
      frame or secret persisted in storage.

Report results with device model, OS version and browser/webview version.

---
name: security-hardening
description: Keep blind model input and generated code synthetic and isolated.
---

Use only the explicit loopback fixture and supplied fictional data. Never send company code, secrets, HARs, personal/customer data, real card details, repo contents, reference implementations, expected oracle or existing reports to candidate generation. No external target, network replay, remote imports, telemetry or arbitrary workloads. Human review and a disposable network-restricted environment are required before executing generated code; a review flag is not a sandbox. Keep generated files and evidence local and ignored by Git.

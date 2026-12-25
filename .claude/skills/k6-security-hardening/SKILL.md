---
name: k6-security-hardening
description: Review test data, test targets, metrics and logs for security and privacy.
---

Use only synthetic identities and dummy payment data. No unauthorized public load, client systems, credentials, raw request/response payloads or secret headers. Normalize endpoints and avoid unique identifiers as metric tags. Never commit generated reports containing sensitive information. Apply the repository target allowlist; request approval for additional environments.

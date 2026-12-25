---
name: k6-loadrunner-conversion
description: Migrate authorized LoadRunner/VuGen HTTP or API scripts to k6 while preserving semantics.
---
Inventory supplied project script, runtime settings, parameter files and supporting source. For web HTTP, map page requests, forms, cookie behavior and parallel resources (only when justified) to k6 HTTP; for API, use parameterized requests, authentication, token and ID correlation, checks and transaction thresholds. Preserve transaction names and pacing; identify unsupported functions and browser-dependent flows. Never replay recorded secrets. Provide a mapping, assumptions, and a fixture smoke result when available. This is AI-assisted migration, not a deterministic importer.

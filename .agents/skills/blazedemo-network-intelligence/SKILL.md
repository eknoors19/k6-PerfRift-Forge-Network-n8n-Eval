---
name: blazedemo-network-intelligence
description: Add transaction-aware k6 browser request instrumentation, discover API drift and compare verified baseline results while preserving BlazeDemo workflows.
---
Read the root AGENTS.md. Identify existing UI transaction boundaries and data sources. Reuse the normal script's flow via a shared module. Keep request capture separate, attribute requests at start, normalize endpoints, avoid high-cardinality tags and private payloads. Validate on one VU against a controlled mock and distinguish timing approximations. Use the approved test environment for actual load; produce a seconds-based transaction report and explain limitations. Do not make claims based solely on timestamp proximity.

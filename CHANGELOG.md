# Change Log

- All notable changes to this project are documented in this file.
- The format is based on [Keep a Changelog](https://keepachangelog.com/).
- This project adheres to [Semantic Versioning](https://semver.org/).

## Version 1.4.0 - tbd

### Added

### Changed

### Fixed

- Elements annotated with `@UI.RecommendationState: 0`, including the foreign keys of such associations, are no longer sent to SAP AI Core as recommendation context; before, they were only excluded as prediction targets. `@UI.RecommendationState: false` is treated the same way. Key elements are always sent, even if opted out, because they are needed to match predictions to rows.

### Removed

## Version 1.3.0 - 2026-10-26

### Added

- **Experimental:** Report model-download progress and replace the fixed per-file timeout with a stall-based one. `install-model` shows a live percentage/rate/ETA line (plain milestone lines when output is piped), and ad-hoc provisioning at startup logs throttled progress. Downloads now abort only after stalling (no data received for a while) plus a generous absolute ceiling, so large models on slow links finish; a stalled startup download fails with guidance to pre-provision via `install-model`.
- Add per-service `embedding.root` for model lookup without changing the CAP project root, and `embedding.offline` for read-only local-then-home model lookup.
- Export `installModel` from `@cap-js/ai/models.js` for validated programmatic provisioning without CAP plugin hooks on import; existing package entrypoints and deep paths remain available.

### Changed

- Download local embedding models into `~/.cds/models` by default on macOS and Windows, shared across projects. Runtime lookup still prefers project-local `.cds/models`; explicit directories remain offline and project-local overrides require explicit repair.

### Fixed

- Register recommendation handlers only on application services. A `READ` handler on the messaging service creates an Event Mesh subscription for the topic `READ`.

## Version 1.2.1 - 2026-10-14

### Fixed

- Relax `onnxruntime-node` peer dependency from an exact `1.20.1` pin to `^1.20.1`, allowing any compatible 1.x release. The synchronous SQLite integration now handles the native binding API changes introduced in 1.21.0 (`initOrt` initialization requirement, `inputMetadata`/`outputMetadata` replacing `inputNames`/`outputNames`).
- Relax `@huggingface/tokenizers` peer dependency from an exact `0.1.3` pin to `^0.2.0`. The `Tokenizer` constructor, `encode` signature, and return shape are identical across `0.1.3` and `0.2.0`.
- Remove local development dependencies from peer dependencies so they are not included in production deployments.

## Version 1.2.0 - 2026-09-07

### Added

- **Experimental:** Extend the standard `sqlite` service and its `sqlite:memory` preset for local CAP development with `VECTOR_EMBEDDING`, model provisioning tooling, and `sentence-transformers/all-MiniLM-L6-v2` as a replaceable default that may change while the feature remains experimental. Local vector embeddings require `@sap/cds^10.1` and `@cap-js/sqlite^3.1`; the package's other capabilities continue to support `@sap/cds>=9`.
- **Experimental:** Add local `SPARQL_EXECUTE` and `sparql_table` support through the optional `oxigraph` peer dependency.

## Version 1.1.0 - 2026-07-20

### Added
- New `@UI.RecommendationState` opt-in annotation for scalar fields to use Regression prediction from RPT-1

### Changed
- Extend `task_type` to `{classification, regression}`

### Fixed
- Row-level authorization is now enforced when collecting the recommendations context
- CDS-to-RPT-1 dtype map now correctly maps `cds.Boolean` to `'string'` and `cds.DateTime`/`cds.Timestamp` to `'string'`, fixing HTTP 422 errors from `/predict`
- Recurisly enhance composition children of draft-enabled entities so recommendations are displayed for nested entities
- Fix empty-rows server crash in `_fetchPrediction` when draft entity compositions are empty, now returns an empty result instead of throwing a TypeError
- RPT-1 inference limits now honoured: `_fetchPrediction` logs a warning and returns empty when `target_columns > 10` or `row columns > 100`, instead of letting the API reject with a 422

## Version 1.0.1 - 2026-05-08

### Fixed
- Empty recommendations on read on active entities are returned empty to avoid UI errors

## Version 1.0.0 - 2026-04-28

### Added
- Out of box support for recommended values in field helps in Fiori UIs by providing an `SAP_Recommendations` navigation property in OData services which contains the recommendations.
- Provide a CAP `AICore` service, via which SAP AI Core artefacts can be queried, like 'resourceGroups', 'deployments' or 'configurations' with `cds.ql` (`SELECT.from(resourceGroups)` and alike).
- Automatically create an AI Core deployment for SAP RPT-1 which is used for the recommended values in single tenant and multi tenant scenarios. 
- Automatically creates an AI Core resource group per tenant in multi tenant scenarios. In single tenant mode the 'default' resource group is used.

# 1. Record architecture decisions

Date: 2025-12-31

## Status

Accepted

## Context

This repository will grow as leadership adds features through tickets. Structural choices (new services, major dependencies, folder layout) need a lightweight record so future contributors understand *why* something was chosen.

## Decision

We will use Architecture Decision Records (ADRs), as described by Michael Nygard, stored in `docs/adr/`.

- Numbered sequentially: `0002-short-title.md`.
- Each ADR has **Status**, **Context**, **Decision**, and **Consequences**.
- Ordinary feature work does not require an ADR. ADRs are for structural or hard-to-reverse choices.

## Consequences

- Contributors can read ADRs before proposing large changes.
- Pull requests that change structure should reference or add an ADR in the PR checklist.
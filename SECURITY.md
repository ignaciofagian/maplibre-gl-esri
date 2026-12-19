# Security policy

## Supported versions

Only the latest published version of each package receives fixes.

## Reporting a vulnerability

Do not open a public issue. Report it privately through
[GitHub Security Advisories](https://github.com/ignaciofagian/maplibre-gl-esri/security/advisories/new),
with the affected package and version, a description and, if you can, a way to reproduce it.

You will get an answer within a week. Once a fix is released the advisory is published, crediting
you unless you prefer otherwise.

## Scope

These packages build request URLs and parse what ArcGIS services answer. Of particular interest:
tokens leaking into URLs or logs, and service answers (symbols, labels, Arcade or SQL expressions,
picture symbols) that could run code or inject markup in the page.

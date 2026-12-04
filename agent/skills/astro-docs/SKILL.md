---
name: astro-docs
description: Look Astro up in its documentation instead of answering from memory. Use when writing, changing or reviewing code in src/web, or answering a question about Astro, such as routing, middleware, integrations, server islands, actions, sessions or content collections.
---

# Astro's documentation

The frontend in `src/web` is on Astro 7, whose APIs change between majors, so check what you use against the
documentation rather than from memory, as the repository's `CLAUDE.md` asks.

- Search the documentation with the `astro-docs` MCP server's tools, which this skill's plugin provides in every
  session, whatever directory it starts in.
- Without them, such as when the server cannot be reached, read the pages on <https://docs.astro.build> instead, and
  say that the MCP server was unavailable.
- Check the version a feature came in against `astro` in `src/web/package.json`.

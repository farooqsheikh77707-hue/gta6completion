# Documentation

Written for whoever maintains this next, including a future me who has
forgotten the reasoning. Each page says what the thing is, and where a
decision was a judgement call, why it went that way.

| Page | What it covers |
| --- | --- |
| [content.md](content.md) | The content files, their schemas, and how to add data |
| [content-guidelines.md](content-guidelines.md) | **How the copy itself gets written** — reading level, SERP research, the invent/translate line |
| [evidence.md](evidence.md) | The evidence model and what each verification level claims |
| [completion.md](completion.md) | The three completion systems and why they never combine |
| [map.md](map.md) | The atlas coordinate system and the location visibility rules |
| [api.md](api.md) | API reference |
| [progress.md](progress.md) | Storage, the import/export format, and share links |
| [database.md](database.md) | The Postgres schema, migrations, and the security review |
| [deploy.md](deploy.md) | Environment variables, going live, backup and restore |
| [quality.md](quality.md) | The checks that exist, what they cover, and what they do not |

## The short version

A GTA 6 100% completion tracker that works with no account and no database.
Content lives in JSON files in `/content`, is validated at build time, and is
prerendered. Progress lives in the visitor's browser. Nothing about a visitor
reaches a server.

Three rules account for most of the odd-looking decisions in this codebase:

1. **Never invent game data.** A number we cannot source is absent, and says
   it is absent. Where sources disagree, the disagreement is published.
2. **The item registry is append-only.** Share links encode positions in it,
   so reordering or removing an id silently corrupts every link already
   shared.
3. **The three completion systems never combine.** There is no single
   percentage, because producing one would mean inventing the weights.

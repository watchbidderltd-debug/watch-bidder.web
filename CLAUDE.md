@AGENTS.md

# Design Reference

When building UI components, consult both sources and combine them:
1. **POC project** at `/home/lowzyyy/Posao/luvore.poc/src/pages/` — reference implementation with visual design decisions already made. Read the relevant page (e.g. `seller/Dashboard.jsx`) before building the equivalent in this project.
2. **Design skill** (`designPrinciples`) — Refactoring UI principles + color palettes + font recommendations. Use the `designPrinciples` skill for layout, hierarchy, spacing, and color decisions.

Always read the POC page first to understand the intended design, then apply Refactoring UI principles to refine it.

# Database Migrations

Never write migration SQL files manually. Always use Drizzle CLI:

1. Edit `backend/src/database/schema.ts` with the schema changes
2. Run `cd backend && npx drizzle-kit generate` to generate the migration
3. Run `cd backend && npx tsx src/migrate.ts` to apply it

# Code Style

Follow Prettier conventions in all backend TypeScript code:
- Single quotes
- Trailing commas everywhere (functions, arrays, objects, imports)
- 80 char print width
- 2 space indent
- Semicolons


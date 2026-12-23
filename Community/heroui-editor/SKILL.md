---
name: heroui-editor
description: Integrate and troubleshoot the heroui-editor React block editor with HeroUI v3 and Lexical. Use when adding an editor, saving JSON, adapting the click-to-edit or sheet examples, or configuring a custom node or toolbar.
license: MIT
metadata:
  author: tszones
  category: Community
---

# HeroUI Editor

## Locate the source

Check the project manifest and existing imports for `heroui-editor`. The package is published on npm as `heroui-editor`. Install it with the host package manager only when the manifest does not already include it, for example `bun add heroui-editor @heroui/react @heroui/styles`. With pnpm 11 or later, always name the version: `pnpm add "heroui-editor@$(npm view heroui-editor version)" @heroui/react @heroui/styles`. Without it, pnpm skips versions published in the last 24 hours and can install `0.0.0-stage`, an empty placeholder without any code. The installation guide lists the files to change for Next.js, Vite, React Router, TanStack Start and Astro. Use the live Playground, source registry and documentation to inspect the public API. Check React 19, HeroUI v3, Tailwind CSS v4 and compatible Lexical 0.54 packages.

The public guides start at [the Markdown index](https://heroui-editor.tszones.com/llms.txt). Run the following `bun scripts/agent.ts` commands from the editor source directory. `bun scripts/agent.ts list --json` lists guides, free source examples, registry items and prompts. Read a guide with `bun scripts/agent.ts docs editor` or print raw TSX with `bun scripts/agent.ts example sheet-editor`. Check the response is Markdown before using it. Use local guides when offline. For strict TypeScript projects with explicit libraries, include `ES2023.Intl` and `ESNext.Disposable`.

## Check the setup

Run `npx heroui-editor@latest doctor --json` in the app after installing, and first whenever the editor does not show, looks wrong or takes no typing. It reads package versions, style imports, theme colors and pages, and reports `id`, `file`, `line` and `fix` for each problem. It changes nothing. `--fix` makes only the changes marked `fixable`; show the user the `changed` lines. `--undo` takes them back. If npx cannot determine an executable, the installed version is older than the command: update `heroui-editor` first. Install the package before running it; without a local copy npx downloads every dependency. The [format](https://heroui-editor.tszones.com/docs/ai-tools#check-a-project) is documented.

## Customize the UI

Read `bun scripts/agent.ts docs source-registry` and inspect `bun scripts/agent.ts registry basic-editor`, or read the published source-registry guide. The registry item contains two files. The similarly named `example basic-editor` shows the built-in toolbar. Check `components.json` for the target directory. Prefer the local development site for a checkout. Use the guide’s add command with `--dry-run` first. Review existing files with `--diff` and merge local edits. Avoid automatic overwrite. If the CLI is unavailable, copy the two licensed files together and install `lucide-react`.

For an existing editor, add just `format-toolbar` and pass `toolbar={<FormatToolbar />}`. Edit the local `formats` list. Keep the composer, document model and history in the package. Import commands and the composer context from `heroui-editor/runtime` to share the same Lexical instance.

## Integrate

1. Check React 19, HeroUI v3, Tailwind v4 and compatible Lexical 0.54 packages. Preserve the host's dependency manager and design tokens. Import `tailwindcss`, `@heroui/styles`, then `heroui-editor/styles.css`. Add `@heroui-pro/react/css` only for HeroUI Pro components/themes, followed by any official Design System export CSS; activate themes on `<html>` with `<name>-light` or `.dark` + `<name>-dark`.
2. Use the public `Editor` export with a height and an accessible `aria-label`. For a focused editor try `toolbar={false}`. For a comment box, limit what people can add with `blocks={['bullet', 'number', 'quote', 'code']}` instead of writing node transforms. For a Chinese interface pass `messages={zhCN}` from `heroui-editor/locales/zh-CN`; do not translate the labels by hand. For blocks, menu items, shortcuts or typed menus of your own, use `defineBlock`, `defineCommand` and `defineTrigger` from `heroui-editor/extend`. For a custom composer read the `extensions` guide first.
3. Restore serialized Lexical JSON through `defaultValue` on mount. Use `seed` only for new documents. There is no controlled `value` prop. When switching documents, finish pending writes and remount with a document key.
4. Accept serialized state in `onChange`. Save after a pause with `useSaveState(save, { editor })` or debounce in the host, preserve unsaved changes on errors and keep stable custom nodes registered when restoring. Use Markdown and HTML for interchange. Two-lane layout requires JSON for a lossless round trip.
5. Read the `content-state` example for snapshots, `click-to-edit` for local editing or `sheet-editor` for a cancellable drawer. Examples keep changes in memory.

## Verify

Run the host's relevant type checks and tests. Exercise keyboard focus, edit, undo, redo, save, reload and cancellation. Test a narrow viewport and both themes. Keep document contents, credentials and purchased archives out of prompts, logs and public artifacts. Report any checks you could not run.

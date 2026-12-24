import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import matter from "gray-matter";

const INDEX = path.resolve(import.meta.dir, "..", "index.ts");

const runOrganize = async (cwd: string) => {
  const proc = Bun.spawn(["bun", INDEX, "organize"], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
};

test("organize keeps YAML-significant descriptions parseable", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "skills-roundtrip-"));
  try {
    await writeFile(path.join(root, "external.yml"), "[]\n");
    await writeFile(
      path.join(root, "README.md"),
      "# T\n\n<!-- skills-table-start -->\n<!-- skills-table-end -->\n",
    );
    const cases = {
      "tricky-skill": "Use when: the user asks for X #1",
      "plain-skill": "Simple description",
    };
    for (const [slug, description] of Object.entries(cases)) {
      const dir = path.join(root, "Community", slug);
      await mkdir(dir, { recursive: true });
      await writeFile(
        path.join(dir, "SKILL.md"),
        `---\nname: ${slug}\ndescription: ${JSON.stringify(description)}\nmetadata:\n  author: tester\n---\n\n# Body\n`,
      );
    }

    const result = await runOrganize(root);
    expect(result.exitCode).toBe(0);

    for (const [slug, description] of Object.entries(cases)) {
      const raw = await readFile(path.join(root, "Community", slug, "SKILL.md"), "utf8");
      const parsed = matter(raw);
      expect(parsed.data.description).toBe(description);
      expect(parsed.data.metadata.category).toBe("Community");
      if (slug === "plain-skill") {
        expect(raw).toContain("description: Simple description\n");
      }
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "actionlint-py==1.7.12.24",
#   "markdown-it-py==4.0.0",
#   "pyyaml==6.0.3",
#   "ruff==0.15.11",
# ]
# ///
"""Run EnLoop's repository checks from the working tree, including new files."""

import os
import re
import subprocess
import sys
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit

import yaml
from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parents[1]
SKILLS = Path(".agents/skills")
WORKFLOWS = Path(".github/workflows")
MARKDOWN = MarkdownIt().enable("table")
TEXT_EXTENSIONS = {".md", ".py", ".yml", ".yaml"}
ROUTE = re.compile(r"\[([a-z0-9-]+)\]\(\.agents/skills/([a-z0-9-]+)/SKILL\.md\)")


def list_files() -> set[Path]:
    # Include the working tree before the first commit, and omit deleted files.
    result = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        capture_output=True,
        check=True,
        timeout=30,
    )
    paths = (Path(os.fsdecode(name)) for name in result.stdout.split(b"\0") if name)
    return {p for p in paths if not p.is_symlink() and p.is_file()}


def check_skill(path: Path, source: str) -> list[str]:
    header, separator, body = source.removeprefix("---\n").partition("\n---\n")
    if not source.startswith("---\n") or not separator or not body.strip():
        return [f"{path}: expected YAML frontmatter and instructions"]
    try:
        fields = yaml.safe_load(header)
    except yaml.YAMLError as error:
        return [f"{path}: invalid skill YAML ({error})"]
    if not isinstance(fields, dict):
        return [f"{path}: expected a mapping in skill frontmatter"]
    name = path.parent.name
    issues = []
    if (
        fields.get("name") != name
        or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name)
        or len(name) > 64
    ):
        issues.append(f"{path}: invalid name or mismatch with directory {name}")
    description = fields.get("description")
    if not isinstance(description, str) or not 1 <= len(description.strip()) <= 1024:
        issues.append(f"{path}: expected a description of 1-1024 characters")
    return issues


def check_routes(guide: str, skills: set[str]) -> list[str]:
    issues = []
    registered = set()
    cells = []
    for token in MARKDOWN.parse(guide):
        if token.type == "tr_open":
            cells = []
        if token.type == "inline":
            cells.append(token.content.strip())
        if token.type != "tr_close" or len(cells) != 3:
            continue
        trigger, link, outcome = cells
        match = ROUTE.fullmatch(link)
        if not match:
            continue
        label, name = match.groups()
        if not trigger or not outcome:
            issues.append(f"AGENTS.md: missing trigger or outcome for {name}")
        if label != name or name not in skills:
            issues.append(f"AGENTS.md: invalid route {label} -> {name}")
        if name in registered:
            issues.append(f"AGENTS.md: duplicate route for {name}")
        registered.add(name)
    for name in sorted(skills - registered):
        issues.append(f"AGENTS.md: missing route for {name}")
    if not skills:
        issues.append(f"{SKILLS}: no skills found")
    return issues


def collect_markdown(source: str) -> tuple[set[str], list[str]]:
    tokens = MARKDOWN.parse(source)
    anchors, links = set(), []
    for index, token in enumerate(tokens):
        if token.type == "heading_open":
            title = tokens[index + 1].content.lower()
            slug = re.sub(r"[^\w -]", "", title).replace(" ", "-")
            anchor = slug
            suffix = 0
            while anchor in anchors:
                suffix += 1
                anchor = f"{slug}-{suffix}"
            anchors.add(anchor)
        for child in token.children or []:
            if child.type in {"link_open", "image"}:
                links.append(child.attrs.get("href") or child.attrs.get("src", ""))
    return anchors, links


def check_links(documents: dict, files: set[Path]) -> list[str]:
    issues = []
    targets = files | {parent for path in files for parent in path.parents}
    for path, (_, links) in documents.items():
        for link in links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            relative = unquote(url.path)
            target = (
                Path(os.path.normpath(path.parent / relative)) if relative else path
            )
            if target not in targets:
                issues.append(f"{path}: missing link target {target}")
            elif url.fragment and target in documents:
                if unquote(url.fragment) not in documents[target][0]:
                    issues.append(f"{path}: missing heading in {link}")
    return issues


def check_text(path: Path, source: str) -> list[str]:
    issues = []
    for number, line in enumerate(source.splitlines(), 1):
        if line.rstrip(" \t") != line or re.match(r"^(<<<<<<< |>>>>>>> |\|{7} )", line):
            issues.append(f"{path}:{number}: trailing whitespace or conflict marker")
    if path.suffix in {".yml", ".yaml"} and path.parts[0] == ".github":
        try:
            yaml.safe_load(source)
        except yaml.YAMLError as error:
            issues.append(f"{path}: invalid YAML ({error})")
    return issues


def check_repository(files: set[Path]) -> list[str]:
    issues, documents, skills = [], {}, set()
    guide = ""
    for path in sorted(files):
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        source = path.read_text(encoding="utf-8")
        issues.extend(check_text(path, source))
        if path.suffix.lower() == ".md":
            documents[path] = collect_markdown(source)
        if path == Path("AGENTS.md"):
            guide = source
        if path.parent.parent == SKILLS and path.name == "SKILL.md":
            skills.add(path.parent.name)
            issues.extend(check_skill(path, source))
    issues.extend(check_routes(guide, skills))
    for folder in sorted(
        {p.parts[2] for p in files if SKILLS in p.parents and len(p.parts) > 3} - skills
    ):
        issues.append(f"{SKILLS / folder}: missing SKILL.md")
    issues.extend(check_links(documents, files))
    return issues


def check_application() -> None:
    commands = [
        ["npm", "ci", "--prefer-offline", "--no-audit", "--no-fund"],
        ["npm", "run", "typecheck"],
        ["npm", "run", "lint"],
        ["npm", "test"],
        ["npm", "run", "build"],
        [
            "npm",
            "exec",
            "--no",
            "--",
            "playwright",
            "install",
            "chromium",
            "--only-shell",
        ],
        ["npm", "run", "test:e2e"],
    ]
    env = dict(os.environ, NEXT_TELEMETRY_DISABLED="1")
    for command in commands:
        subprocess.run(command, check=True, env=env, timeout=300)


def main() -> int:
    os.chdir(ROOT)
    tests = unittest.defaultTestLoader.discover("scripts", pattern="test_*.py")
    if not tests.countTestCases():
        sys.exit("No repository tests found in scripts/")
    if not unittest.TextTestRunner().run(tests).wasSuccessful():
        return 1
    files = list_files()
    issues = check_repository(files)
    workflows = sorted(
        p for p in files if p.parent == WORKFLOWS and p.suffix in {".yml", ".yaml"}
    )
    if not workflows:
        issues.append(f"{WORKFLOWS}: no workflows found")
    for issue in issues:
        print(issue, file=sys.stderr)
    if workflows:
        subprocess.run(["actionlint", *workflows], check=True, timeout=60)
    subprocess.run(
        ["ruff", "check", "--quiet", "--no-cache", "scripts"], check=True, timeout=60
    )
    subprocess.run(
        ["ruff", "format", "--check", "--no-cache", "scripts"], check=True, timeout=60
    )
    if issues:
        return 1
    check_application()
    print("Repository and application checks passed.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(f"Repository checks failed: {error}")

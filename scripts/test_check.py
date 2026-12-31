import os
import subprocess
import unittest
from contextlib import chdir
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from check import check_application, check_repository, list_files

SKILL = Path(".agents/skills/review/SKILL.md")
GUIDE = Path("AGENTS.md")
ROUTE = f"| Review | [review]({SKILL}) | Findings |\n"


class ApplicationChecks(unittest.TestCase):
    @patch("check.subprocess.run")
    def test_build_precedes_browser_tests(self, run):
        check_application()
        commands = [call.args[0] for call in run.call_args_list]
        self.assertEqual(commands[0][:2], ["npm", "ci"])
        self.assertLess(
            commands.index(["npm", "run", "build"]),
            commands.index(["npm", "run", "test:e2e"]),
        )
        self.assertTrue(all(call.kwargs["check"] for call in run.call_args_list))

    @patch("check.subprocess.run")
    def test_missing_npm_or_failed_install_stops_checks(self, run):
        for error in (
            FileNotFoundError("npm"),
            subprocess.CalledProcessError(1, "npm"),
        ):
            with self.subTest(error=error):
                run.reset_mock()
                run.side_effect = error
                with self.assertRaises(type(error)):
                    check_application()
                run.assert_called_once()


class RepositoryChecks(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.enterContext(chdir(directory))
        # A Git hook may export the real checkout and index into this process.
        self.enterContext(patch.dict(os.environ))
        for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"):
            os.environ.pop(key, None)
        subprocess.run(["git", "init", "-q"], check=True, timeout=10)
        SKILL.parent.mkdir(parents=True)
        SKILL.write_text(
            "---\nname: review\ndescription: Review changes\n---\nCheck the diff.\n"
        )
        GUIDE.write_text("| When | Skill | Result |\n| --- | --- | --- |\n" + ROUTE)

    def check(self):
        return check_repository(list_files())

    def test_new_files_are_checked_before_the_first_commit(self):
        Path("new file.md").write_text("[heading](#two-words)\n\n## Two words\n")
        self.assertEqual(self.check(), [])
        Path("new file.md").write_text("[broken](missing.md)\n")
        self.assertIn("new file.md: missing link target missing.md", self.check())

    def test_deleted_staged_target_does_not_mask_a_broken_route(self):
        subprocess.run(["git", "add", str(SKILL)], check=True, timeout=10)
        SKILL.unlink()
        self.assertIn("AGENTS.md: invalid route review -> review", self.check())

    def test_mismatched_skill_name_is_rejected(self):
        SKILL.write_text(SKILL.read_text().replace("name: review", "name: other"))
        self.assertTrue(any("mismatch" in issue for issue in self.check()))

    def test_invalid_frontmatter_fails_with_the_skill_path(self):
        for header in ("name: [", "- review", "name: review\ndescription: null"):
            with self.subTest(header=header):
                SKILL.write_text(f"---\n{header}\n---\nReview the diff.\n")
                self.assertTrue(
                    any(issue.startswith(str(SKILL)) for issue in self.check())
                )

    def test_duplicate_triggers_are_reported(self):
        GUIDE.write_text(GUIDE.read_text() + ROUTE)
        self.assertIn("AGENTS.md: duplicate route for review", self.check())

    def test_example_routes_do_not_register_skills(self):
        GUIDE.write_text(f"```md\n{ROUTE}```\n")
        self.assertIn("AGENTS.md: missing route for review", self.check())

    def test_a_link_without_a_trigger_cannot_define_a_route(self):
        GUIDE.write_text(GUIDE.read_text().replace("| Review |", "| |"))
        self.assertIn("AGENTS.md: missing trigger or outcome for review", self.check())

    def test_files_in_an_unregistered_skill_directory_need_an_entry_point(self):
        folder = Path(".agents/skills/deploy")
        folder.mkdir()
        (folder / "notes.md").write_text("Deployment steps\n")
        self.assertIn(f"{folder}: missing SKILL.md", self.check())

    def test_malformed_issue_form_reports_the_file(self):
        form = Path(".github/ISSUE_TEMPLATE/bug.yml")
        form.parent.mkdir(parents=True)
        form.write_text("body: [\n")
        self.assertTrue(
            any(issue.startswith(f"{form}: invalid YAML") for issue in self.check())
        )

    def test_ignores_code_and_external_urls_but_validates_images_and_headings(self):
        Path("Notes.md").write_text("## A heading\n\n## A heading\n")
        SKILL.write_text(
            SKILL.read_text()
            + (
                "`[example](missing)` [web](https://example.com)\n"
                "[valid](../../../Notes.md#a-heading-1) [broken](../../../Notes.md#absent)\n"
                "![missing](../../../image.png)\n"
            )
        )
        self.assertEqual(
            self.check(),
            [
                f"{SKILL}: missing heading in ../../../Notes.md#absent",
                f"{SKILL}: missing link target image.png",
            ],
        )

    def test_flags_conflict_markers_and_trailing_space_with_line_numbers(self):
        Path("sample.py").write_text("<<<<<<< HEAD\nprint(1) \n")
        self.assertEqual(
            [message.split(":")[1] for message in self.check()], ["1", "2"]
        )

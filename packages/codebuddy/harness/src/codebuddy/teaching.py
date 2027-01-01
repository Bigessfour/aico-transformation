"""One editable teaching process shared by chat and native app instructions."""
import json
from codebuddy import HARNESS_HOME


def instructions():
    settings_path = HARNESS_HOME / 'configs/teaching.json'
    if not settings_path.is_file():
        return ''
    settings = json.loads(settings_path.read_text())
    skills = HARNESS_HOME / 'src/codebuddy/skills'
    if not skills.is_dir():
        return 'Instructor settings:\n' + json.dumps(settings, ensure_ascii=False, indent=2)
    skill = '\n'.join((skills / name / 'SKILL.md').read_text() for name in ('teach-question', 'hint') if (skills / name / 'SKILL.md').is_file())
    return skill + '\nInstructor settings:\n' + json.dumps(settings, ensure_ascii=False, indent=2)
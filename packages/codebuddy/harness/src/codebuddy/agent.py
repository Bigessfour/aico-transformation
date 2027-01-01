"""Chat with the running profile's identity; the student profile also loads the teaching process."""
from codebuddy import ROOT, PROFILE, models
from codebuddy.core import registry, state
from codebuddy.conversation import converse
from codebuddy.teaching import instructions


def reply(text, history=None, config=None, skill=None, selected_tool=None):
    state.make_folders()
    system = PROFILE['identity'] + ('\n' + instructions() if PROFILE['teaching'] else '')
    if skill:
        system += '\nAdditional selected skill:\n' + skill
    return converse(text, history, config or models.settings(), system=system,
                    root=ROOT, models=models, registry=registry, selected_tool=selected_tool)
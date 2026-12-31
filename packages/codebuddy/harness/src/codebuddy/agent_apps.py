"""Placeholder — portal Lambda uses the bedrock provider only."""


def reply(config, messages):
    raise ValueError(f"Provider {config.get('provider')} is not available in the portal Lambda harness.")
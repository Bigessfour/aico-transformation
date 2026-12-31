"""Shared tool-calling conversation engine; each harness supplies its own context."""
import json


def converse(text, history, config, *, system, root, models, registry, selected_tool=None):
    if config['provider'] not in ('ollama','mlx'):
        messages=[*(history or []),{'role':'user','content':text}]
        answer,receipt=models.chat(config,[{'role':'system','content':system},*messages])
        return {'text':answer['content'],'messages':[*messages,answer],'models':[receipt],'actions':receipt.get('actions',[])}
    catalog = {t['name']: t for t in registry.tools() if t['name'] not in ('model_chat', 'github') or t['name'] == selected_tool}
    tools = [{'type': 'function', 'function': {'name': t['name'],
              'description': t['description'], 'parameters': t['inputSchema']}} for t in catalog.values()]
    messages = [{'role': 'system', 'content': system}, *(history or []), {'role': 'user', 'content': text}]
    receipts, actions = [], []
    for _ in range(24):
        message, receipt = models.chat(config, messages, tools)
        receipts.append(receipt)
        messages.append(message)
        calls = message.get('tool_calls') or []
        if not calls:
            if not message.get('content'):
                raise ValueError('Provider returned neither text nor tool calls; use a model with tool support')
            return {'text': message['content'], 'messages': messages[1:], 'models': receipts, 'actions': actions}
        for call in calls:
            function = call['function']
            name, args = function['name'], function['arguments']
            args = json.loads(args) if isinstance(args, str) else args
            try:
                if name not in catalog:
                    raise ValueError('Tool unavailable: ' + name)
                if name in ('lesson_review', 'lab_run'):
                    args = {**args, **config}
                result = str(registry.handler(catalog[name])(args, root))
            except Exception as error:
                result = f'{type(error).__name__}: {error}'
            actions.append({'tool': name, 'arguments': args, 'result': result})
            messages.append({'role': 'tool', 'name': name, 'tool_name': name,
                             'tool_call_id': call.get('id', name), 'content': result})
    raise ValueError('Tool budget reached; no completion claimed. Narrow the lesson or lab.')
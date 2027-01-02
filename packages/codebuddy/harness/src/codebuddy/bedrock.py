"""Amazon Bedrock Converse transport for the CodeBuddy harness (Code Platoon portal Lambda)."""
import json
import os
import re

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError


def _client():
    # Must finish before the Lambda handler deadline (25s), Lambda (28s), and API Gateway (29s).
    return boto3.client(
        'bedrock-runtime',
        region_name=_region(),
        config=Config(
            connect_timeout=3,
            read_timeout=22,
            retries={'mode': 'standard', 'total_max_attempts': 1},
        ),
    )


def _model_id(config):
    return (config.get('model') or os.environ.get('BEDROCK_MODEL_ID') or 'us.xai.grok-4.7').strip()


def _region():
    return os.environ.get('AWS_REGION', 'us-east-1')


def _is_grok(model_id: str) -> bool:
    return bool(re.search(r'grok-4\.[67]', model_id, re.I))


def _to_bedrock_messages(messages):
    system_blocks = []
    out = []
    for msg in messages:
        role = msg.get('role')
        content = msg.get('content') or ''
        if role == 'system':
            system_blocks.append({'text': content})
            continue
        bedrock_role = 'user' if role == 'user' else 'assistant'
        out.append({'role': bedrock_role, 'content': [{'text': content}]})
    return system_blocks, out


def _extract_text(content_blocks):
    chunks = []
    for block in content_blocks or []:
        if 'text' in block and block['text'].strip():
            chunks.append(block['text'].strip())
    return '\n\n'.join(chunks)


def converse_messages(config, messages, json_output=False, max_tokens=2048):
    model_id = _model_id(config)
    client = _client()
    system, converse_messages_list = _to_bedrock_messages(messages)
    kwargs = {
        'modelId': model_id,
        'messages': converse_messages_list,
        'inferenceConfig': {'maxTokens': max_tokens},
    }
    if system:
        kwargs['system'] = system
    if _is_grok(model_id):
        kwargs['additionalModelRequestFields'] = {'reasoning_effort': 'low'}
    try:
        response = client.converse(**kwargs)
    except ClientError as err:
        raise RuntimeError(err.response.get('Error', {}).get('Message', str(err))) from err
    text = _extract_text(response.get('output', {}).get('message', {}).get('content'))
    if not text:
        reason = response.get('stopReason')
        raise RuntimeError(f'Bedrock returned no text (stopReason={reason})')
    if json_output:
        text = text.strip()
        if text.startswith('```'):
            text = '\n'.join(text.splitlines()[1:-1])
    message = {'role': 'assistant', 'content': text}
    receipt = {
        'provider': 'bedrock',
        'requested_model': model_id,
        'reported_model': model_id,
        'usage': response.get('usage'),
    }
    return message, receipt


def converse_stream(config, messages, on_delta, max_tokens=2048):
    """Optional streaming via ConverseStream; calls on_delta(str) for each text delta."""
    model_id = _model_id(config)
    client = _client()
    system, converse_messages_list = _to_bedrock_messages(messages)
    kwargs = {
        'modelId': model_id,
        'messages': converse_messages_list,
        'inferenceConfig': {'maxTokens': max_tokens},
    }
    if system:
        kwargs['system'] = system
    if _is_grok(model_id):
        kwargs['additionalModelRequestFields'] = {'reasoning_effort': 'low'}
    stream = client.converse_stream(**kwargs)
    usage = None
    for event in stream.get('stream', []):
        if 'contentBlockDelta' in event:
            delta = event['contentBlockDelta'].get('delta', {})
            if 'text' in delta and delta['text']:
                on_delta(delta['text'])
        elif 'metadata' in event and isinstance(event['metadata'], dict):
            if event['metadata'].get('usage'):
                usage = event['metadata']['usage']
    return usage
"""Mutating smoke for an explicitly supplied, disposable CCCC_HOME only."""
import os
import sys
import tempfile
from pathlib import Path

from cccc_sdk import CCCCClient
from cccc_sdk.errors import DaemonAPIError, IncompatibleDaemonError

assert os.environ.get('CCCC_HOME'), 'Run only against an isolated CCCC_HOME'
c = CCCCClient()
g = c.group_create(title='SDK release fixture')['group']['group_id']
c.group_set_state(group_id=g, state='paused')
with tempfile.TemporaryDirectory(prefix='cccc-sdk-project-') as folder:
    c.attach(group_id=g, path=folder)
    # Paused Group: this command is never started and no provider is contacted.
    actor = c.actor_add(group_id=g, actor_id='fixture', runtime='custom',
                        command=[sys.executable, '-c', 'pass'], model_label='SDK fixture model')['actor']
    assert actor['model_label'] == 'SDK fixture model'
    listed = next(row for row in c.actor_list(g)['actors'] if row['id'] == 'fixture')
    assert listed['runtime_session_replaced_at'] is None
    assert listed['runtime_session_replaced_reasons'] is None
    note_target = {'group_id': g, 'by': 'user', 'target_actor_id': 'fixture'}
    saved_note = '### Review\nKeep this note.'
    c.call('actor_notes_set', {**note_target, 'content': saved_note})
    try:
        c.call('actor_notes_set', {**note_target, 'content': 'Draft\n## Other section'})
    except DaemonAPIError as error:
        assert error.code == 'invalid_args'
    else:
        raise AssertionError('new section accepted in a member note')
    assert c.call('actor_notes_get', note_target)['content'] == saved_note
    c.call('actor_notes_clear', note_target)
    try:
        c.call('send', {'group_id': g, 'by': 'user', 'to': ['fixture'],
                        'message_mode': 'mail', 'text': 'must not be sent',
                        'scope_key': 'unsupported-sdk-argument'})
    except DaemonAPIError as error:
        assert error.code == 'unknown_arguments'
        assert error.details == {'unknown': ['scope_key'], 'new_side_effects': False}
    else:
        raise AssertionError('unknown message argument accepted')
    event = c.send(group_id=g, text='release mail', message_mode='mail', to=['fixture'])['event']
    c.assert_compatible(require_ops=['inbox_summary'])
    summary = c.inbox_summary(group_id=g, cutoff='2020-01-01T00:00:00Z')
    assert next(row for row in summary['actors'] if row['actor_id'] == 'fixture')['awaiting_count'] == 1
    exact = c.message_history_exact(group_id=g, actor_id='fixture', event_id=event['id'])
    assert exact['messages'][0]['id'] == event['id'] and 'release mail' in exact['delivery_text']
    c.inbox_read(group_id=g, actor_id='fixture')
    c.reply(group_id=g, reply_to=event['id'], text='reply', by='fixture')
    path = Path(folder) / 'file.txt'
    path.write_text('SDK artifact fixture')
    c.send_files(group_id=g, paths=[str(path)], message_mode='mail', to=['fixture'])

    draft = dict(group_id=g, paths=[str(path)], by='fixture', to=['user'],
                 message_mode='request_reply', client_id='python-attachment',
                 question={'v': 1, 'prompt': 'What should change?'})
    sent = c.send_files(**draft)['event']
    assert sent['data']['question']['prompt'] == draft['question']['prompt']
    path.unlink()
    assert c.send_files(**draft)['event']['id'] == sent['id']

    rev = c.context_get(group_id=g)['coordination']['constraints_rev']
    assert rev == 0
    c.coordination_brief_update(group_id=g, by='user', constraints=['Review first'], constraints_rev=rev)
    try:
        c.coordination_brief_update(group_id=g, by='user', constraints=[], constraints_rev=rev)
    except DaemonAPIError as error:
        assert error.code == 'version_conflict'
    else:
        raise AssertionError('stale constraint list accepted')
    saved = c.context_get(group_id=g)['coordination']
    assert saved['brief']['constraints'] == ['Review first']
    assert saved['constraint_meta'][0]['id'] and 'constraint_sources' not in saved

    c.connect_catalog(group_id=g)
    try:
        c.context_sync(group_id=g, by='user', if_version='stale', ops=[{'op': 'coordination.brief.update', 'objective': 'must not persist'}])
    except DaemonAPIError as error:
        assert error.code == 'version_conflict'
    else:
        raise AssertionError('stale context accepted')
    try:
        c.assert_compatible(require_ops=['connect_direct_configure'])
    except IncompatibleDaemonError:
        pass
    else:
        raise AssertionError('unsafe operation falsely verified')

    # Structured answers use generic IPC; the paused Group never starts a provider.
    def ask():
        return c.call('send', {
            'group_id': g, 'by': 'fixture', 'to': ['user'],
            'message_mode': 'request_reply', 'text': '',
            'question': {'v': 1, 'prompt': 'Which route?', 'options': [
                {'label': 'First'}, {'label': 'Second'}]},
        })['event']['id']

    note = '  中文 and a condition\n'
    args = {'group_id': g, 'source_event_id': ask(), 'by': 'user',
            'client_id': 'python-answer-note',
            'answer': {'v': 2, 'option_id': 'B', 'note': note}}
    answer = c.call('reply_request_answer', args)
    assert answer['event']['data']['answer'] == args['answer']
    assert answer['event']['data']['text'] == 'Selected B: Second\n\nNote: ' + note
    assert c.call('reply_request_answer', args)['event']['id'] == answer['event']['id']
    for changed, code in [
        ({**args, 'answer': {**args['answer'], 'note': 'different'}}, 'idempotency_conflict'),
        ({**args, 'client_id': 'python-closed'}, 'reply_request_closed'),
    ]:
        try:
            c.call('reply_request_answer', changed)
        except DaemonAPIError as error:
            assert error.code == code, error.code
        else:
            raise AssertionError('invalid answer retry accepted')
    for index, value in enumerate([{'v': 1, 'option_id': 'A'}, {'v': 1, 'text': '  Other\n'}]):
        result = c.call('reply_request_answer', {
            'group_id': g, 'source_event_id': ask(), 'by': 'user',
            'client_id': f'python-v1-{index}', 'answer': value,
        })
        assert result['event']['data']['answer'] == value

    task = c.context_sync(group_id=g, by='user', ops=[
        {'op': 'task.create', 'title': 'SDK task search fixture',
         'checklist': [{'text': 'Verify checksum', 'status': 'done'}]},
    ])['changes'][0]['task_id']
    found = c.call('task_list', {'group_id': g, 'query': 'CHECKSUM', 'limit': 10})
    assert [row['id'] for row in found['tasks']] == [task]
    step = c.send(group_id=g, by='fixture', to=['user'], message_mode='send',
                  text='Please review the result.')['event']['id']
    child = c.task_create(group_id=g, by='fixture', title='Review the result', parent_id=task,
                          assignee='fixture', waiting_on='user', user_instructions=[step])['changes'][0]['task_id']
    step_summary = c.call('user_reply_requests_summary', {
        'by': 'user', 'group_ids': [g], 'include_user_tasks': True,
    })
    item, = step_summary['groups'][0]['user_tasks']['items']
    assert item['task_id'] == child and item['user_instructions'] == [step]
    assert item['reply_target']['id'] == 'fixture'
    query = {'group_id': g, 'by': 'user', 'include_parent': True}
    pair = c.call('task_list', {**query, 'task_id': child})
    assert pair['task']['id'] == child and pair['parent']['id'] == task
    # An empty string must not turn into an empty list and clear the instructions.
    try:
        c.task_update(group_id=g, task_id=child, by='user', user_instructions='')
    except DaemonAPIError as error:
        assert error.code == 'invalid_args'
    else:
        raise AssertionError('invalid instructions accepted')
    assert c.call('task_list', {**query, 'task_id': child})['task'] == pair['task']
    assert c.call('task_list', {**query, 'task_id': task})['parent'] is None
    c.task_update(group_id=g, task_id=child, by='user', notes='Reviewed', status='done')
    saved = c.call('task_list', {**query, 'task_id': child})['task']
    assert saved['status'] == 'done' and saved['notes'] == 'Reviewed'
    assert 'user_instructions' not in saved
    task_event = c.send(group_id=g, text=f'Review {task}', message_mode='mail', to=['fixture'])['event']
    matches = c.call('ledger_search', {'group_id': g, 'task_id': task})['events']
    assert [event['id'] for event in matches] == [task_event['id']]

    # Metadata changes retain Markdown paths; archive/restore differs from delete.
    document = 'notes/sdk.md'
    c.assistant_voice_document_save(group_id=g, document_path=document, content='# SDK fixture')
    library = c.assistant_voice_document_library_update(group_id=g, action='create_folder', name='Meetings')
    folder_id = library['folders'][0]['folder_id']
    c.assistant_voice_document_library_update(group_id=g, action='rename_folder', folder_id=folder_id, name='Notes')
    c.assistant_voice_document_library_update(group_id=g, action='rename', document_path=document, name='Summary')
    c.assistant_voice_document_library_update(group_id=g, action='move', document_path=document, folder_id=folder_id)
    c.assistant_voice_document_archive(group_id=g, document_path=document)
    library = c.assistant_voice_document_library(group_id=g)
    assert library['documents'][0]['status'] == 'archived'
    assert (Path(folder) / document).read_text() == '# SDK fixture'
    library = c.assistant_voice_document_library_update(group_id=g, action='restore', document_path=document)
    assert library['documents'][0]['folder_id'] == folder_id
    assert library['documents'][0]['status'] == 'active'
    c.assistant_voice_document_library_update(group_id=g, action='move', document_path=document, folder_id='')
    order = [f'folder:{folder_id}', f'document:{document}']
    library = c.assistant_voice_document_library_update(group_id=g, action='reorder_root', root_order=order)
    assert library['root_order'] == order
    library = c.assistant_voice_document_library_update(group_id=g, action='reorder_root', root_order=[])
    assert library['root_order'] == []
    c.assistant_voice_document_library_update(group_id=g, action='remove_folder', folder_id=folder_id)
    deleted = c.assistant_voice_document_delete(group_id=g, document_path=document)
    assert deleted['event']['data']['action'] == 'deleted'
    assert not (Path(folder) / document).exists()
    assert c.assistant_voice_document_library(group_id=g)['documents'] == []
    try:
        c.assistant_voice_document_library_update(group_id=g, action='restore', document_path=document)
    except DaemonAPIError:
        pass
    else:
        raise AssertionError('permanently deleted document restored')

    # Persist runtime configuration only; the paused Group starts no provider/browser.
    terminal = c.actor_add(group_id=g, actor_id='writer', runtime='grok')['actor']
    assert terminal['runner'] == 'pty' and terminal['runtime_state_source'] == 'terminal'
    background = c.actor_add(group_id=g, actor_id='reviewer', title='writer',
                             runtime='grok', runtime_mode='acp')['actor']
    assert background['runner'] == 'headless' and background['runtime_state_source'] == 'managed_session'
    assert background['runtime_mode'] == 'acp'

    # A reply must not follow a departed sender's ID to a different member's title.
    original = c.send(group_id=g, by='writer', to=['user'], message_mode='send', text='Draft')['event']
    c.actor_remove(group_id=g, actor_id='writer')
    try:
        c.reply(group_id=g, reply_to=original['id'], text='Do not redirect')
    except DaemonAPIError as error:
        assert error.code == 'invalid_recipient', error.code
    else:
        raise AssertionError('reply to a departed sender was accepted')
    redirected = c.reply(group_id=g, reply_to=original['id'], text='Please review', message_mode='mail', to=['reviewer'])
    assert redirected['event']['data']['to'] == ['reviewer']

    for actor_id, runtime in [('chat1', 'web_model'), ('chat2', 'web_model'), ('bot', 'grok_web_model')]:
        actor = c.actor_add(group_id=g, actor_id=actor_id, runtime=runtime)['actor']
        assert actor['runtime'] == runtime and actor['runner'] == 'headless'
    assert c.group_show(group_id=g)['group']['state'] == 'paused'
print('Installed Python artifact: messaging, V1/V2 answers, task search, files, conflicts, safe probes, Voice library lifecycle and Web Model configuration passed')

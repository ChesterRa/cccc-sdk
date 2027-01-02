//! Mutating smoke: run only with an explicitly supplied disposable CCCC_HOME.
use cccc_sdk::{ActorAvatarUpdateOptions, CCCCClient, VoiceDocumentLibraryAction as Action};
use serde_json::{json, Map, Value};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let home = std::path::PathBuf::from(
        std::env::var_os("CCCC_HOME").expect("isolated CCCC_HOME required"),
    );
    let client = CCCCClient::discover()?;
    let call = |op: &str, args: Value| client.call(op, args.as_object().expect("object").clone());
    let group = call("group_create", json!({"title":"Rust SDK release fixture"}))?;
    let group_id = group["group"]["group_id"].as_str().expect("group id");
    call(
        "group_set_state",
        json!({"group_id":group_id,"state":"paused"}),
    )?;
    call(
        "actor_add",
        json!({"group_id":group_id,"actor_id":"fixture","runtime":"custom",
               "command":[std::env::current_exe()?.to_string_lossy()]}),
    )?;
    let listed = call("actor_list", json!({"group_id":group_id}))?;
    let fixture = listed["actors"]
        .as_array()
        .expect("actor list")
        .iter()
        .find(|row| row["id"] == "fixture")
        .expect("fixture actor");
    assert_eq!(
        fixture.get("runtime_session_replaced_at"),
        Some(&Value::Null)
    );
    assert_eq!(
        fixture.get("runtime_session_replaced_reasons"),
        Some(&Value::Null)
    );
    let note_target = json!({"group_id":group_id,"by":"user","target_actor_id":"fixture"});
    let set_note = |content: &str| {
        let mut args = note_target.clone();
        args["content"] = json!(content);
        call("actor_notes_set", args)
    };
    let saved_note = "### Review\nKeep this note.";
    set_note(saved_note)?;
    assert!(matches!(
        set_note("Draft\n## Other section"),
        Err(cccc_sdk::Error::Daemon(error)) if error.code == "invalid_args"
    ));
    assert_eq!(
        call("actor_notes_get", note_target.clone())?["content"],
        saved_note
    );
    call("actor_notes_clear", note_target)?;
    match call(
        "send",
        json!({"group_id":group_id,"by":"user","to":["fixture"],
            "message_mode":"mail","text":"must not be sent",
            "scope_key":"unsupported-sdk-argument"}),
    ) {
        Err(cccc_sdk::Error::Daemon(error)) => {
            assert_eq!(error.code, "unknown_arguments");
            assert_eq!(
                error.details,
                json!({"unknown":["scope_key"],"new_side_effects":false})
            );
        }
        other => panic!("expected unknown_arguments, got {other:?}"),
    }
    let event = call(
        "send",
        json!({"group_id":group_id,"text":"release mail","message_mode":"mail",
               "to":["fixture"],"by":"user"}),
    )?;
    let event_id = event["event"]["id"].as_str().expect("event id");
    let exact = client.message_history_exact(group_id, "fixture", event_id, "user")?;
    assert_eq!(exact["messages"][0]["id"], event_id);
    let summary = client.inbox_summary(group_id, "2020-01-01T00:00:00Z", "user")?;
    assert_eq!(
        summary
            .actors
            .iter()
            .find(|row| row.actor_id == "fixture")
            .unwrap()
            .awaiting_count,
        1
    );
    let ask = || -> Result<String, Box<dyn std::error::Error>> {
        let result = call(
            "send",
            json!({"group_id":group_id,"by":"fixture","to":["user"],
                "message_mode":"request_reply","text":"",
                "question":{"v":1,"prompt":"Which route?",
                    "options":[{"label":"First"},{"label":"Second"}]}}),
        )?;
        Ok(result["event"]["id"].as_str().expect("request id").into())
    };
    let note = "  中文 and a condition\n";
    let args = json!({"group_id":group_id,"source_event_id":ask()?,"by":"user",
        "client_id":"rust-answer-note","answer":{"v":2,"option_id":"B","note":note}});
    let answer = call("reply_request_answer", args.clone())?;
    assert_eq!(answer["event"]["data"]["answer"], args["answer"]);
    assert_eq!(
        answer["event"]["data"]["text"],
        format!("Selected B: Second\n\nNote: {note}")
    );
    assert_eq!(
        call("reply_request_answer", args.clone())?["event"]["id"],
        answer["event"]["id"]
    );
    for (changed, code) in [
        {
            let mut changed = args.clone();
            changed["answer"]["note"] = json!("different");
            (changed, "idempotency_conflict")
        },
        {
            let mut changed = args.clone();
            changed["client_id"] = json!("rust-closed");
            (changed, "reply_request_closed")
        },
    ] {
        match call("reply_request_answer", changed) {
            Err(cccc_sdk::Error::Daemon(error)) => assert_eq!(error.code, code),
            other => panic!("expected {code}, got {other:?}"),
        }
    }
    for (index, value) in [
        json!({"v":1,"option_id":"A"}),
        json!({"v":1,"text":"  Other\n"}),
    ]
    .into_iter()
    .enumerate()
    {
        let result = call(
            "reply_request_answer",
            json!({"group_id":group_id,"source_event_id":ask()?,"by":"user",
                "client_id":format!("rust-v1-{index}"),"answer":value}),
        )?;
        assert_eq!(result["event"]["data"]["answer"], value);
    }
    let path = "notes/sdk.md";
    call(
        "assistant_voice_document_save",
        json!({"group_id":group_id,"document_path":path,"content":"# SDK fixture"}),
    )?;
    let library = client.assistant_voice_document_library_update(
        group_id,
        &Action::CreateFolder {
            name: "Meetings".into(),
        },
        None,
    )?;
    let folder_id = library.folders[0].folder_id.clone();
    for action in [
        Action::RenameFolder {
            folder_id: folder_id.clone(),
            name: "Notes".into(),
        },
        Action::Rename {
            document_path: path.into(),
            name: "Summary".into(),
        },
        Action::Move {
            document_path: path.into(),
            folder_id: folder_id.clone(),
        },
    ] {
        client.assistant_voice_document_library_update(group_id, &action, None)?;
    }
    call(
        "assistant_voice_document_archive",
        json!({"group_id":group_id,"document_path":path}),
    )?;
    let library = client.assistant_voice_document_library(group_id)?;
    assert_eq!(library.documents[0]["status"], "archived");
    let file = home
        .join("voice-secretary")
        .join(group_id)
        .join("documents")
        .join(path);
    assert_eq!(std::fs::read_to_string(&file)?, "# SDK fixture");
    let library = client.assistant_voice_document_library_update(
        group_id,
        &Action::Restore {
            document_path: path.into(),
        },
        None,
    )?;
    assert_eq!(library.documents[0]["status"], "active");
    assert_eq!(library.documents[0]["folder_id"], folder_id);
    client.assistant_voice_document_library_update(
        group_id,
        &Action::Move {
            document_path: path.into(),
            folder_id: "".into(),
        },
        None,
    )?;
    let order = vec![format!("folder:{folder_id}"), format!("document:{path}")];
    let library = client.assistant_voice_document_library_update(
        group_id,
        &Action::ReorderRoot {
            root_order: order.clone(),
        },
        None,
    )?;
    assert_eq!(library.root_order, order);
    let library = client.assistant_voice_document_library_update(
        group_id,
        &Action::ReorderRoot { root_order: vec![] },
        None,
    )?;
    assert!(library.root_order.is_empty());
    client.assistant_voice_document_library_update(
        group_id,
        &Action::RemoveFolder { folder_id },
        None,
    )?;
    let deleted = client.assistant_voice_document_delete(group_id, path, None)?;
    assert_eq!(deleted["event"]["data"]["action"], "deleted");
    assert!(!file.exists());
    assert!(client
        .assistant_voice_document_library(group_id)?
        .documents
        .is_empty());
    assert!(client
        .assistant_voice_document_library_update(
            group_id,
            &Action::Restore {
                document_path: path.into()
            },
            None
        )
        .is_err());

    // Persist configuration only. No browser/provider starts in this paused Group.
    let terminal = call(
        "actor_add",
        json!({"group_id":group_id,"actor_id":"writer","runtime":"grok"}),
    )?;
    assert_eq!(terminal["actor"]["runner"], "pty");
    assert_eq!(terminal["actor"]["runtime_state_source"], "terminal");
    let background = call(
        "actor_add",
        json!({"group_id":group_id,"actor_id":"reviewer","title":"writer",
               "runtime":"grok","runtime_mode":"acp"}),
    )?;
    assert_eq!(background["actor"]["runner"], "headless");
    assert_eq!(
        background["actor"]["runtime_state_source"],
        "managed_session"
    );
    assert_eq!(background["actor"]["runtime_mode"], "acp");

    let original = call(
        "send",
        json!({"group_id":group_id,"by":"writer","to":["user"],"message_mode":"send","text":"Draft"}),
    )?;
    let parent = original["event"]["id"].as_str().expect("message ID");
    call(
        "actor_remove",
        json!({"group_id":group_id,"actor_id":"writer"}),
    )?;
    assert!(matches!(
        client.reply(group_id, parent, "Do not redirect", "user"),
        Err(cccc_sdk::Error::Daemon(error)) if error.code == "invalid_recipient"
    ));
    let redirected = call(
        "reply",
        json!({"group_id":group_id,"by":"user","to":["reviewer"],"reply_to":parent,
               "text":"Please review","message_mode":"mail"}),
    )?;
    assert_eq!(redirected["event"]["data"]["to"], json!(["reviewer"]));

    for (id, runtime) in [
        ("chat1", "web_model"),
        ("chat2", "web_model"),
        ("bot", "grok_web_model"),
    ] {
        let actor = call(
            "actor_add",
            json!({"group_id":group_id,"actor_id":id,"runtime":runtime}),
        )?;
        assert_eq!(actor["actor"]["runtime"], runtime);
        assert_eq!(actor["actor"]["runner"], "headless");
    }
    let group: Map<String, Value> = client.group_show(group_id)?;
    assert_eq!(group["group"]["state"], "paused");

    let task = call(
        "context_sync",
        json!({"group_id":group_id,"by":"user","ops":[{
            "op":"task.create","title":"SDK task search fixture",
            "checklist":[{"text":"Verify checksum","status":"done"}]
        }]}),
    )?;
    let task_id = task["changes"][0]["task_id"].as_str().expect("task id");
    let found = call(
        "task_list",
        json!({"group_id":group_id,"query":"CHECKSUM","limit":10}),
    )?;
    assert_eq!(found["tasks"].as_array().unwrap().len(), 1);
    assert_eq!(found["tasks"][0]["id"], task_id);
    let step = call(
        "send",
        json!({"group_id":group_id,"by":"fixture","to":["user"],
               "message_mode":"send","text":"Please review the result."}),
    )?;
    let instructions = json!([step["event"]["id"]]);
    let child = client.context_sync(
        group_id,
        "user",
        vec![
            json!({"op":"task.create","title":"Review the result","parent_id":task_id,
                    "assignee":"fixture","waiting_on":"user","user_instructions":instructions}),
        ],
    )?;
    let child_id = child["changes"][0]["task_id"].as_str().expect("child id");
    let summary = call(
        "user_reply_requests_summary",
        json!({"group_ids":[group_id],"by":"user","include_user_tasks":true}),
    )?;
    let items = &summary["groups"][0]["user_tasks"]["items"];
    assert_eq!(items.as_array().unwrap().len(), 1);
    assert_eq!(items[0]["task_id"], child_id);
    assert_eq!(items[0]["user_instructions"], instructions);
    assert_eq!(items[0]["reply_target"]["id"], "fixture");
    let with_parent = |id: &str| {
        call(
            "task_list",
            json!({"group_id":group_id,"by":"user","task_id":id,"include_parent":true}),
        )
    };
    let pair = with_parent(child_id)?;
    assert_eq!(pair["task"]["id"], child_id);
    assert_eq!(pair["parent"]["id"], task_id);
    assert_eq!(with_parent(task_id)?.get("parent"), Some(&Value::Null));
    let badge = json!({"text":"RS","color":"teal"});
    let updated = client.actor_avatar_update(
        group_id,
        "fixture",
        &ActorAvatarUpdateOptions::Badge {
            initials: Some("RS"),
            color: Some("teal"),
        },
        Some("fixture"),
    )?;
    assert_eq!(updated["actor"]["avatar_badge"], badge);
    let request = call(
        "send",
        json!({"group_id":group_id,"by":"fixture","to":["user"],
               "message_mode":"request_reply","text":format!("Review {task_id}")}),
    )?;
    let event = &request["event"];
    assert_eq!(event["data"]["sender_avatar_badge"], badge);
    let matches = call(
        "ledger_search",
        json!({"group_id":group_id,"task_id":task_id}),
    )?;
    let events = matches["events"].as_array().expect("task search results");
    assert_eq!(events.len(), 1);
    assert_eq!(events[0]["id"], event["id"]);

    let removed = call(
        "actor_remove",
        json!({"group_id":group_id,"actor_id":"fixture"}),
    )?;
    assert_eq!(removed["reply_cleanup"], json!({"closed":1,"failed":0}));
    let statuses = call(
        "ledger_statuses",
        json!({"group_id":group_id,"event_ids":[event["id"]]}),
    )?;
    let event_id = event["id"].as_str().expect("request event id");
    assert_eq!(
        statuses["statuses"][event_id]["user_request"]["cancel_reason"],
        "requester_removed"
    );
    println!("Installed Rust artifact: V1/V2 answers, task search, avatar and reply cleanup, Voice library lifecycle and Web Model configuration passed");
    Ok(())
}

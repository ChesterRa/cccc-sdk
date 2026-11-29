//! Official Rust client for CCCC daemon IPC v1.
//!
//! The client discovers the daemon from `CCCC_HOME`, sends one NDJSON request
//! per connection, and exposes both a generic JSON API and focused helpers for
//! common workflows.

mod client;
mod connect;
mod endpoint;
mod error;
mod protocol;
mod voice;

pub use client::{ActorAvatarUpdateOptions, CCCCClient, CompatibilityRequirements};
pub use connect::{ConnectCatalogOptions, ConnectSendOptions};
pub use endpoint::{discover_endpoint, DaemonEndpoint};
pub use error::{DaemonError, Error, Result};
pub use protocol::{
    ContextDetail, DaemonRequest, DaemonResponse, GroupActivityCounts, GroupActivityMember,
    GroupActivityResult, InboxSummaryActor, InboxSummaryResult, MessageHistoryMode,
    MessageHistoryOptions, MessageMode, PingResult, ReplyMessageMode, TerminalHistoryOptions,
    TerminalHistoryResult, TerminalResizeResult, TerminalSinceHistory, TerminalSinceOptions,
    TerminalSinceResult, TerminalSnapshotOptions, TerminalSnapshotResult, WebModelDeliveryMode,
    WebModelDeliveryPreference, WebModelDeliveryPreferencesResult, WebModelRecoveredTurn,
    WebModelRecoveredTurnDelivery, WebModelRuntimeRecoverTurnResult,
};
pub use voice::{VoiceDocumentFolder, VoiceDocumentLibrary, VoiceDocumentLibraryAction};

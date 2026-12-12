# Dear My Future — local desktop app

The owner wants GO to read and update the app directly through the existing Octord tools, with a local CLI for maintenance. Use the installed deterministic entry `/home/yggmetro/.local/bin/dear-my-future-agent`, starting with `catalog` and `read`. Direct local maintenance needs no model or UI clicking; normal connected-chat access uses the owner-authorized bridge described below.

Apply only the owner's current requested task. Read exact project/task IDs and current revision; send a JSON request on stdin to `apply` with a stable `requestId`, `expectedRevision`, `actor: "GO"` and bounded `operations`. Never mark tasks complete or invent saved hours/revenue merely because the interface can write. An update receipt proves a local edit, not execution, delivery or owner approval.

If a write is uncertain, call `receipt REQUEST_ID` before repeating anything. Identical requests replay the original receipt without new effects; reuse of the same ID with changed input is rejected. A definite CONFLICT means no write: read latest state, reconcile the requested fields and use a new request ID. Never clear the receipt table, history, credentials or app data to bypass a conflict.

The native app polls this same local database. Keep unsaved modal/task drafts and use three-way merging or explicit field conflict choices. Remote chats require the existing Octord connection and an online laptop bridge; their own localhost is not this laptop. Claim only the verified route, not all chats.

Source: this independent repository. Installed runtime: `~/.local/share/dear-my-future-app`. Data: `~/.local/share/dear-my-future/future.sqlite3` (respect XDG_DATA_HOME). Source/install are separate copies; install updates with `python3 install.py` and verify hashes. Do not kill an existing window with unsaved work to update it; normal close/reopen loads the new code.

Keep work light. Use explicit working directories, standard-library temporary-database tests and the bounded native smoke. No dependency installs, full builds, heavy browser suites, VMs or unrelated YGG repository edits. The owner-authorized connector scope below includes isolated Octord source, hosted CI/release and the one shared-tunnel path.

Commands: `python3 -m unittest discover -s tests -p 'test_*.py' -v`; `node --test tests/model.test.mjs`; `python3 tests/native_flow_smoke.py` (one temporary native window). The plan and design reference are under docs/.

## Owner correction: use the existing Octord connector

The owner clarified that GO must access the app like Notion, explicitly through หมึก (Octopus/Octord). This supersedes the embedded command-composer interpretation. The visible chat entry was retired; preserve its historical go_command/go_command_event records, private mapping and backup history. Do not auto-dispatch old prompts or restore the composer without a new request.

Use the existing connected Octord entry: alpaca_catalog then alpaca_result future_start_here/list_projects/get_project/read_moon/get_receipt, and alpaca_execute future_apply_changes. Read exact current schemas, revisions and IDs. Use one stable request_id and reconcile its receipt after uncertainty. Local CLI remains a direct maintenance path to the same SQLite. Do not confuse a successful edit with task execution or owner approval.

The authorized integration also affects independent source /home/yggmetro/workspaces/dear-my-future-octord (GitHub ygg-octopus), existing protected ygg-alpaca Worker and one path ingress on existing shared tunnel. No new Worker, Access policy, DNS, storage, paid model or credentials. Existing user systemd service dear-my-future-bridge uses installed future_bridge.py with private local future-bridge.json. It binds loopback only and validates RS256 downstream owner assertions via fixed public JWKS. Never package private configs, DB, access tokens, backup files or app profiles. The native window remains local and polls the same DB.

Source of exact six-tool schema is future_api.py. Regenerate the independent Octord contract with scripts/export_future_contract.py after changes; compare schema hash. Full Octord suites/build run on existing GitHub-hosted workflow only. Keep all source repos independent; do not copy runtime services into YGG SYSTEM. Read exact current owning instructions and deployed version before release, preserving concurrent changes and every existing binding/secret.

For a new explicitly submitted legacy [Dear My Future command:ID] message, read/get/start its durable record and finish a real Thai response through dear-my-future-go as the old handoff protocol instructs. This is historical compatibility, not the normal entry or standing authority for new work.

## Tracking flow owner correction

This app is for tracking and updating, not approval. Sun holds planning/active/paused; Moon holds completed/tracking/developing. Legacy review is displayed as tracking. Portfolio is the all-project Dashboard. Moving never completes tasks. Use progress.add for factual dated updates, optionally taskId, through the existing future_apply_changes tool. Read journal pages with future_get_project update_offset/update_limit/task_id. Read current project/IDs/revision first; do not invent status, progress, task completion or hours.

Append-only local progress_log is atomic with document/receipt writes and survives capped recent events. Backups carry optional progressLogs; restore merges immutable records and does not fabricate creation entries or erase newer notes. Preserve historical reports including orphan project snapshots. Schema hash and independent Octord generated contract must remain paired. Normal client catalog refresh only. New native app ID v14 opens the installed flow while preserving any old window/drafts; no profile/reset cleanup.

Categories: digital_product, software, general (legacy default). Digital tracking keys deliverable/channel/feedback; software version/environment/issues. Partial Agent tracking patches merge supplied keys; explicit empty strings clear one key. Native category switches preserve both groups' values. Existing projects are not silently inferred/reclassified. Digital asset indexes reuse validated fields/attachments with optional assetIndex, assetVersion and assetStage (source/working/ready/published). Edit same ID/file reference, preserve other assets. Never claim a path/link index imported bytes; remote tools expose metadata only.

## v1.5 owner-directed CRUD and future purpose

Owner explicitly requested add/edit/delete capabilities including workflow, brief and status. Use only a specific current owner instruction, not capability as standing deletion authority. Typed operations add settings.update, project.delete, task.delete, product.delete, brief.set, workflow.upsert/delete, field.upsert/delete. Preserve journals/receipts/snapshots/file blobs; no database/history reset. Read deleted-project history through seventh tool future_read_history. Deleted project/task IDs are reserved; use fresh IDs for new work. field.upsert accepts known typed properties only, supports partial existing-item patches, and rejects typos.

Future purpose is optional settings.futurePurpose. Native sidebar edits it and start_here returns readable settings; never invent its content. Settings modal uses a baseline and three-way merge to retain concurrent GO updates or show conflicts. v1.5 app files require normal reopen; preserve open windows and drafts. Check current free memory before opening any new native test/window. The last observed laptop state was around200MiB available and full swap; use static rendering/palette checks and lightweight tests until headroom improves. No heavy local workload.

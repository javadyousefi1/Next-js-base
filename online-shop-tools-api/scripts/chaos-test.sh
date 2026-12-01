#!/usr/bin/env bash
# Chaos test for both AI steps against real PostgreSQL, Redis, MinIO and RabbitMQ:
#   phase 1 — sellers upload catalog items (step 1: prepare the garment image);
#   phase 2 — sellers request generations for the prepared items (step 2: final picture).
#
# The AI stand-in behaves like a slow, unreliable provider (1.5–3 s per call, and
# deterministic faults by row ID). While work flows, the script breaks every moving
# part, then checks that each row reached exactly its expected outcome and that
# every failure path really ran (from the worker logs).
#
# Expected outcome per catalog item and per generation, from the first character of its ID:
#   0, 1, 2  → the AI fails:           `failed` at once (no retries), credits refunded
#   3        → gets a 429 the first time: deferred, then `completed`
#   other    → `completed`
# Every request is charged credits; the ledger must match every wallet afterwards.
#
# Usage (from the repository root, with Docker running and the dev stack stopped):
#   bash apps/api/scripts/chaos-test.sh            # cleans up everything at the end
#   KEEP=1 bash apps/api/scripts/chaos-test.sh     # keeps containers and logs
# A run takes about 20 minutes, mostly waiting for the last retries (15, 60, 300 s).
# It uses its own Docker Compose project and volumes, so your dev data is untouched.

set -euo pipefail

# ── Settings ─────────────────────────────────────────────────────────────────
UPLOAD_SECONDS=${UPLOAD_SECONDS:-150}   # how long sellers keep uploading
UPLOAD_PAUSE=${UPLOAD_PAUSE:-0.5}       # seconds between uploads
DRAIN_TIMEOUT=${DRAIN_TIMEOUT:-900}     # seconds to wait for every item to finish
PROJECT=shop-tools-chaos
API=http://127.0.0.1:3001
QUEUE=catalog.item.prepare.v1
PARKED=$QUEUE.parked
GENERATION_QUEUE=generation.create.v1

API_DIR=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
COMPOSE=(docker compose -p "$PROJECT" -f "$API_DIR/docker/docker-compose.yml")

export NODE_ENV=development SMS_MODE=console CATALOG_GRAYSCALE=false NO_COLOR=1
export JWT_SECRET=chaos-test-secret-at-least-32-characters-long
export DB_HOST=127.0.0.1 DB_USER=shop_tools DB_PASS=local-postgres DB_NAME=online_shop_tools
export MINIO_ACCESS_KEY=minioadmin MINIO_SECRET_KEY=minioadmin
export RABBITMQ_URL="amqp://shop_tools:local-rabbit@127.0.0.1:5672?heartbeat=15"
export CATALOG_WORKER_CONCURRENCY=4
# A slow, unreliable AI, and a reconciler fast enough to see within the test.
export FAKE_AI_LATENCY_MS=3000 FAKE_AI_FAULTS=true
export JOB_STALE_MINUTES=1 JOB_RECONCILE_INTERVAL_SECONDS=20
# Fewer AI slots than worker slots (2 workers x 4), so the shared limiter really throttles.
export AI_MAX_CONCURRENCY=3

log() { printf '\n\033[1m[%s] %s\033[0m\n' "$(date +%T)" "$*"; }
fail() { printf '\n\033[31mFAIL: %s\033[0m\n' "$*"; exit 1; }
sql() { "${COMPOSE[@]}" exec -T postgres psql -U shop_tools -d online_shop_tools -tA -c "$1"; }
json() { node -pe "const v = JSON.parse(require('fs').readFileSync(0)); $1"; }
rabbit_api() { curl -s -u shop_tools:local-rabbit "http://127.0.0.1:15672/api/$1" "${@:2}"; }
queue_depth() { rabbit_api "queues/%2F/$1" | json 'v.messages ?? "unknown"'; }

# Stops a background process and reaps it, so bash prints no "Killed" notice.
stop_process() { # $1 = signal, $2 = pid
  kill "-$1" "$2" 2>/dev/null || true
  wait "$2" 2>/dev/null || true
}

cleanup() {
  for pid in ${API_PID:-} ${WORKER1_PID:-} ${WORKER2_PID:-} ${UPLOADER:-} ${REQUESTER:-}; do stop_process TERM "$pid"; done
  if [[ "${KEEP:-}" != 1 ]]; then
    "${COMPOSE[@]}" down -v >/dev/null 2>&1 || true
    rm -rf "$WORK"
  else
    echo "Kept containers (project $PROJECT) and logs in $WORK"
  fi
}
trap cleanup EXIT

# ── Processes ────────────────────────────────────────────────────────────────
start_api() {
  RUN_MODE=api node "$API_DIR/dist/main.js" >>"$WORK/api.log" 2>&1 &
  API_PID=$!
  for _ in $(seq 1 60); do curl -sf "$API/health" >/dev/null && return; sleep 1; done
  fail "API did not start (see $WORK/api.log)"
}

start_worker() { # $1 = WORKER1 or WORKER2
  node "$API_DIR/dist/worker.js" >>"$WORK/$1.log" 2>&1 &
  printf -v "$1_PID" '%s' "$!"
}

wait_port() { # $1 = port
  for _ in $(seq 1 60); do (echo >"/dev/tcp/127.0.0.1/$1") 2>/dev/null && return; sleep 1; done
  fail "nothing listens on port $1"
}

# ── 1. Prepare ───────────────────────────────────────────────────────────────
log "Checking prerequisites"
for tool in docker node pnpm curl; do command -v "$tool" >/dev/null || fail "$tool is required"; done
for port in 5432 6379 9000 5672 3001; do
  if (echo >"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    fail "port $port is in use; stop your dev stack first (docker compose stop) and any running API"
  fi
done

log "Starting PostgreSQL, Redis, MinIO and RabbitMQ (project $PROJECT)"
"${COMPOSE[@]}" up -d postgres redis minio rabbitmq >/dev/null
for port in 5432 6379 9000 5672 15672; do wait_port "$port"; done
until sql "SELECT 1" >/dev/null 2>&1; do sleep 1; done
until rabbit_api overview | grep -q rabbitmq_version; do sleep 1; done

log "Building the API and running migrations"
pnpm --dir "$API_DIR" run build >/dev/null
pnpm --dir "$API_DIR" run migration:run >/dev/null

log "Creating test photos"
node -e '
  const sharp = require(process.argv[1] + "/node_modules/sharp");
  const make = (color, file) => sharp({ create: { width: 2000, height: 2000, channels: 3,
      background: color, noise: { type: "gaussian", mean: 128, sigma: 20 } } })
    .jpeg({ quality: 80 }).toFile(file);
  Promise.all([["#c33", "front"], ["#3c3", "back"], ["#33c", "worn"]]
    .map(([c, v]) => make(c, process.argv[2] + "/" + v + ".jpg")));
' "$API_DIR" "$WORK"
for view in front back worn; do
  size=$(($(wc -c <"$WORK/$view.jpg")))
  ((size < 5 * 1024 * 1024)) || fail "$view.jpg is larger than the 5 MiB upload limit"
done

log "Starting the API (RUN_MODE=api) and two workers"
start_api
start_worker WORKER1
start_worker WORKER2
until [[ "$(queue_depth "$QUEUE")" =~ ^[0-9]+$ ]]; do sleep 1; done # workers declared the queue

log "Signing in"
PHONE=09120000999
curl -sf -X POST "$API/api/getOtp" -H 'Content-Type: application/json' -d "{\"phone\":\"$PHONE\"}" >/dev/null
OTP=$(grep -o "$PHONE: [0-9]\{4\}" "$WORK/api.log" | tail -1 | cut -d' ' -f2)
TOKEN=$(curl -sf -X POST "$API/api/verifyOtp" -H 'Content-Type: application/json' \
  -d "{\"phone\":\"$PHONE\",\"otp\":\"$OTP\"}" | json 'v.data.accessToken')
[[ -n "$TOKEN" ]] || fail "could not sign in"
# Enough credits for every upload and generation, given like an admin adjustment.
sql "INSERT INTO wallet_transactions (id, user_id, amount, balance_after, type, note)
     SELECT gen_random_uuid(), user_id, 1000000, balance + 1000000, 'admin_adjustment', 'chaos test' FROM wallets
     WHERE user_id = (SELECT id FROM users WHERE phone = '$PHONE');
     UPDATE wallets SET balance = balance + 1000000 WHERE user_id = (SELECT id FROM users WHERE phone = '$PHONE')" >/dev/null

# ── 2. Upload continuously while breaking things ─────────────────────────────
uploader() {
  local end=$(($(date +%s) + UPLOAD_SECONDS))
  while (($(date +%s) < end)); do
    local body code
    body=$(curl -s -w '\n%{http_code}' -H "Authorization: Bearer $TOKEN" -F audience=women \
      -F "front=@$WORK/front.jpg" -F "back=@$WORK/back.jpg" -F "worn=@$WORK/worn.jpg" \
      "$API/api/catalog" 2>/dev/null || true)
    code=${body##*$'\n'}
    if [[ "$code" == 201 ]]; then
      echo "${body%$'\n'*}" | json 'v.data.id' >>"$WORK/accepted.txt"
    else
      echo "${code:-000}" >>"$WORK/rejected.txt"
    fi
    sleep "$UPLOAD_PAUSE"
  done
}
touch "$WORK/accepted.txt" "$WORK/rejected.txt"
log "Uploading for ${UPLOAD_SECONDS}s"
uploader &
UPLOADER=$!

sleep 5
log "Chaos 1/8: publish a message that is not a catalog job straight into the queue"
rabbit_api "exchanges/%2F/shop.events/publish" -X POST -H 'Content-Type: application/json' \
  -d "{\"properties\":{\"message_id\":\"chaos-garbage\"},\"routing_key\":\"$QUEUE\",\"payload\":\"not a catalog job\",\"payload_encoding\":\"string\"}" >/dev/null

sleep 5
log "Chaos 2/8: kill -9 worker1 in the middle of its jobs, then restart it"
stop_process KILL "$WORKER1_PID"; sleep 5; start_worker WORKER1

sleep 10
log "Chaos 3/8: kill RabbitMQ for 20s (uploads continue into the outbox)"
"${COMPOSE[@]}" kill rabbitmq >/dev/null; sleep 20; "${COMPOSE[@]}" start rabbitmq >/dev/null; wait_port 5672

sleep 10
log "Chaos 4/8: stop MinIO for 20s (running jobs are deferred, uploads fail)"
"${COMPOSE[@]}" stop minio >/dev/null; sleep 20; "${COMPOSE[@]}" start minio >/dev/null; wait_port 9000

sleep 10
log "Chaos 5/8: lose the broker's messages (stop workers, let jobs queue up, purge the queue)"
stop_process TERM "$WORKER1_PID"; stop_process TERM "$WORKER2_PID"
sleep 10
echo "  purging $(queue_depth "$QUEUE") queued messages; the reconciler must recover their items"
rabbit_api "queues/%2F/$QUEUE/contents" -X DELETE >/dev/null
start_worker WORKER1; start_worker WORKER2

sleep 10
log "Chaos 6/8: restart PostgreSQL"
"${COMPOSE[@]}" restart postgres >/dev/null; wait_port 5432

sleep 10
log "Chaos 7/8: stop worker2 gracefully (SIGTERM) while it works, and start it again"
stop_process TERM "$WORKER2_PID"; start_worker WORKER2

sleep 10
log "Chaos 8/8: kill -9 the API and restart it"
stop_process KILL "$API_PID"; sleep 3; start_api

wait "$UPLOADER"
ACCEPTED=$(($(wc -l <"$WORK/accepted.txt")))
REJECTED=$(($(wc -l <"$WORK/rejected.txt")))
log "Uploads done: $ACCEPTED accepted, $REJECTED rejected while services were down"
((ACCEPTED > 0)) || fail "no upload was accepted"

# ── Helpers for waiting and checking ─────────────────────────────────────────
problems=0
check() { # $1 = description, $2 = actual, $3 = expected (compared as text, spaces trimmed)
  if [[ "$(echo $2)" == "$(echo $3)" ]]; then echo "  ok    $1 ($2)"; else echo "  FAIL  $1: got $2, expected $3"; problems=$((problems + 1)); fi
}
at_least_one() { # $1 = description, $2 = count
  if (($2 > 0)); then echo "  ok    $1 ($2)"; else echo "  FAIL  $1: never happened"; problems=$((problems + 1)); fi
}
id_list() { # $1 = file of IDs → 'a','b',...
  node -e 'console.log(require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map((id) => `'"'"'${id}'"'"'`).join(","))' "$1"
}

wait_for_rows() { # $1 = table
  log "Waiting up to ${DRAIN_TIMEOUT}s for every row of $1 to finish (retries take up to ~6 minutes)"
  local deadline=$((SECONDS + DRAIN_TIMEOUT)) pending
  while :; do
    pending=$(($(sql "SELECT count(*) FROM $1 WHERE status IN ('queued', 'retrying')")))
    echo "  pending: $pending"
    ((pending == 0)) && return
    ((SECONDS < deadline)) || fail "$pending rows of $1 still pending after ${DRAIN_TIMEOUT}s"
    sleep 15
  done
}

# Checks each row's status and attempt against the fault its ID was given, and that
# results download through the signed link the API returns (and only for completed rows).
verify_rows() { # $1 = table, $2 = API path, $3 = file of accepted IDs
  local table=$1 path=$2 accepted
  accepted=$(($(wc -l <"$3")))
  check "$table: accepted requests found" "$(sql "SELECT count(*) FROM $table WHERE id IN ($(id_list "$3"))")" "$accepted"
  check "$table: failing rows (ID 0…, 1…, 2…) not failed on attempt 1 with a reason" \
    "$(sql "SELECT count(*) FROM $table WHERE left(id::text, 1) IN ('0', '1', '2') AND NOT (status = 'failed' AND attempt = 1 AND failure_reason IS NOT NULL)")" 0
  check "$table: other rows (incl. 429 on ID 3…) not completed" \
    "$(sql "SELECT count(*) FROM $table WHERE left(id::text, 1) NOT IN ('0', '1', '2') AND status <> 'completed'")" 0
  check "$table: rows without a charge" \
    "$(sql "SELECT count(*) FROM $table r WHERE NOT EXISTS (SELECT 1 FROM wallet_transactions t WHERE t.type = 'charge' AND t.reference_id = r.id AND t.amount = -r.credits_charged)")" 0
  check "$table: failed rows not refunded exactly once, or completed rows refunded" \
    "$(sql "SELECT count(*) FROM $table r WHERE (SELECT count(*) FROM wallet_transactions t WHERE t.type = 'refund' AND t.reference_id = r.id AND t.amount = r.credits_charged) <> CASE WHEN r.status = 'failed' THEN 1 ELSE 0 END")" 0
  check "$table: completed rows without a result key" \
    "$(sql "SELECT count(*) FROM $table WHERE status = 'completed' AND result_key IS NULL")" 0
  at_least_one "$table: rows with a failing ID" "$(sql "SELECT count(*) FROM $table WHERE left(id::text, 1) IN ('0', '1', '2')")"
  at_least_one "$table: rows rate limited once (ID 3…)" "$(sql "SELECT count(*) FROM $table WHERE left(id::text, 1) = '3'")"

  local bad_completed=0 bad_failed=0 url code
  for id in $(sql "SELECT id FROM $table WHERE status = 'completed'"); do
    url=$(curl -s -H "Authorization: Bearer $TOKEN" "$API/api/$path/$id" | json 'v.data.resultUrl ?? ""')
    code=$([[ -n "$url" ]] && curl -s -o /dev/null -w '%{http_code}' "$url" || echo none)
    [[ "$code" == 200 ]] || bad_completed=$((bad_completed + 1))
  done
  for id in $(sql "SELECT id FROM $table WHERE status = 'failed'"); do
    url=$(curl -s -H "Authorization: Bearer $TOKEN" "$API/api/$path/$id" | json 'v.data.resultUrl ?? ""')
    [[ -z "$url" ]] || bad_failed=$((bad_failed + 1))
  done
  check "$table: completed rows whose signed result link does not download" "$bad_completed" 0
  check "$table: failed rows that have a result link" "$bad_failed" 0
}

# ── 3. Verify phase 1 ────────────────────────────────────────────────────────
wait_for_rows catalog_items
log "Verifying phase 1 (catalog items)"
verify_rows catalog_items catalog "$WORK/accepted.txt"

# ── 4. Phase 2: generations ──────────────────────────────────────────────────
log "Phase 2: creating a model, pose and background as an admin"
sql "UPDATE users SET role = 'admin' WHERE phone = '$PHONE'" >/dev/null # the API reloads the role per request
created_id() { json 'v.data.id'; }
MODEL_ID=$(curl -sf -H "Authorization: Bearer $TOKEN" -F name=Sara -F gender=female -F hasHijab=true \
  -F "front=@$WORK/front.jpg" -F "left=@$WORK/back.jpg" -F "right=@$WORK/worn.jpg" "$API/api/models" | created_id)
POSE_ID=$(curl -sf -H "Authorization: Bearer $TOKEN" -F "name=Full body" -F "image=@$WORK/back.jpg" "$API/api/poses" | created_id)
BACKGROUND_ID=$(curl -sf -H "Authorization: Bearer $TOKEN" -F name=Studio -F "image=@$WORK/worn.jpg" "$API/api/backgrounds" | created_id)
[[ -n "$MODEL_ID" && -n "$POSE_ID" && -n "$BACKGROUND_ID" ]] || fail "could not create the model, pose and background"

requester() { # one generation request per completed catalog item
  for catalog_id in $(sql "SELECT id FROM catalog_items WHERE status = 'completed' ORDER BY created_at"); do
    local body code
    body=$(curl -s -w '\n%{http_code}' -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
      -d "{\"catalogId\":\"$catalog_id\",\"modelId\":\"$MODEL_ID\",\"poseId\":\"$POSE_ID\",\"backgroundId\":\"$BACKGROUND_ID\"}" \
      "$API/api/generations" 2>/dev/null || true)
    code=${body##*$'\n'}
    if [[ "$code" == 201 ]]; then echo "${body%$'\n'*}" | created_id >>"$WORK/generations.txt"; fi
    sleep "$UPLOAD_PAUSE"
  done
}
touch "$WORK/generations.txt"
log "Requesting a generation for every completed catalog item"
requester &
REQUESTER=$!

sleep 10
log "Phase 2 chaos 1/3: kill -9 worker1 while it waits on the AI, then restart it"
stop_process KILL "$WORKER1_PID"; sleep 5; start_worker WORKER1

sleep 10
log "Phase 2 chaos 2/3: kill RabbitMQ for 15s"
"${COMPOSE[@]}" kill rabbitmq >/dev/null; sleep 15; "${COMPOSE[@]}" start rabbitmq >/dev/null; wait_port 5672

sleep 10
log "Phase 2 chaos 3/3: stop MinIO for 15s"
"${COMPOSE[@]}" stop minio >/dev/null; sleep 15; "${COMPOSE[@]}" start minio >/dev/null; wait_port 9000

wait "$REQUESTER"
log "Generation requests accepted: $(($(wc -l <"$WORK/generations.txt")))"
wait_for_rows generations
log "Verifying phase 2 (generations)"
verify_rows generations generations "$WORK/generations.txt"

# ── 5. Verify the queues and that every failure path really ran ──────────────
log "Verifying queues (after 10s, so RabbitMQ queue statistics are current)"
sleep 10
check "unpublished outbox messages" "$(sql "SELECT count(*) FROM outbox_events WHERE published_at IS NULL")" 0
check "messages left in $QUEUE" "$(queue_depth "$QUEUE")" 0
check "messages left in $GENERATION_QUEUE" "$(queue_depth "$GENERATION_QUEUE")" 0
check "parked catalog messages (only the injected one)" "$(queue_depth "$PARKED")" 1
check "parked generation messages" "$(queue_depth "$GENERATION_QUEUE.parked")" 0
check "reason of the parked message" \
  "$(rabbit_api "queues/%2F/$PARKED/get" -X POST -H 'Content-Type: application/json' \
    -d '{"count":1,"ackmode":"ack_requeue_true","encoding":"auto"}' |
    json 'v[0]?.properties?.headers?.["x-parked-reason"] ?? "none"')" "invalid message"

log "Verifying that every failure path was exercised (from the worker logs)"
count_logs() { cat "$WORK"/WORKER*.log | grep -c "$1" || true; }
at_least_one "AI failures failed and refunded" "$(count_logs 'failed: ')"
at_least_one "AI 429s that paused every worker" "$(count_logs 'AI rate limited')"
at_least_one "jobs deferred while MinIO was down" "$(count_logs 'storage unavailable')"
at_least_one "messages redelivered after a worker died" "$(count_logs 'Redelivered')"
at_least_one "RabbitMQ pauses with backoff" "$(count_logs 'RabbitMQ paused')"
at_least_one "lost jobs recovered by the reconciler" "$(sql "SELECT coalesce(sum(recovery_count), 0) FROM catalog_items")"
at_least_one "messages parked" "$(count_logs 'Parked a')"

check "wallets whose balance differs from their ledger" \
  "$(sql "SELECT count(*) FROM wallets w WHERE balance <> (SELECT coalesce(sum(amount), 0) FROM wallet_transactions t WHERE t.user_id = w.user_id)")" 0

echo
for table in catalog_items generations; do
  echo "  $table: $(sql "SELECT string_agg(status || ' ' || n, ', ') FROM (SELECT status, count(*) n FROM $table GROUP BY status ORDER BY status) s")"
done
echo "  Logs: $WORK (kept only with KEEP=1)"

((problems == 0)) || fail "$problems check(s) failed"
printf '\n\033[32mPASS: both AI steps survived every failure, and every row reached its expected outcome\033[0m\n'

# Backend Coding Challenge

This repository demonstrates a backend architecture that handles asynchronous tasks, workflows, and job execution using TypeScript, Express.js, and TypeORM. The project showcases how to:

- Define and manage entities such as `Task` and `Workflow`.
- Use a `WorkflowFactory` to create workflows from YAML configurations.
- Implement a `TaskRunner` that executes jobs associated with tasks and manages task and workflow states.
- Run tasks asynchronously using a background worker.

## Key Features

1. **Entity Modeling with TypeORM**  
   - **Task Entity:** Represents an individual unit of work with attributes like `taskType`, `status`, `progress`, and references to a `Workflow`.
   - **Workflow Entity:** Groups multiple tasks into a defined sequence or steps, allowing complex multi-step processes.

2. **Workflow Creation from YAML**  
   - Use `WorkflowFactory` to load workflow definitions from a YAML file.
   - Dynamically create workflows and tasks without code changes by updating YAML files.

3. **Asynchronous Task Execution**  
   - A background worker (`taskWorker`) continuously polls for `queued` tasks.
   - The `TaskRunner` runs the appropriate job based on a task’s `taskType`.

4. **Robust Status Management**  
   - `TaskRunner` updates the status of tasks (from `queued` to `in_progress`, `completed`, or `failed`).
   - Workflow status is evaluated after each task completes, ensuring you know when the entire workflow is `completed` or `failed`.

5. **Dependency Injection and Decoupling**  
   - `TaskRunner` takes in only the `Task` and determines the correct job internally.
   - `TaskRunner` handles task state transitions, leaving the background worker clean and focused on orchestration.

## Project Structure

```
src
├─ models/
│   ├─ world_data.json  # Contains world data for analysis
│   
├─ models/
│   ├─ Result.ts        # Defines the Result entity
│   ├─ Task.ts          # Defines the Task entity
│   ├─ Workflow.ts      # Defines the Workflow entity
│   
├─ jobs/
│   ├─ Job.ts           # Job interface
│   ├─ JobFactory.ts    # getJobForTaskType function for mapping taskType to a Job
│   ├─ TaskRunner.ts    # Handles job execution & task/workflow state transitions
│   ├─ DataAnalysisJob.ts (example)
│   ├─ EmailNotificationJob.ts (example)
│
├─ workflows/
│   ├─ WorkflowFactory.ts  # Creates workflows & tasks from a YAML definition
│
├─ workers/
│   ├─ taskWorker.ts    # Background worker that fetches queued tasks & runs them
│
├─ routes/
│   ├─ analysisRoutes.ts # POST /analysis endpoint to create workflows
│
├─ data-source.ts       # TypeORM DataSource configuration
└─ index.ts             # Express.js server initialization & starting the worker
```

## Getting Started

### Prerequisites
- Node.js (LTS recommended)
- npm or yarn
- SQLite or another supported database

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/backend-coding-challenge.git
   cd backend-coding-challenge
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure TypeORM:**
    - Edit `data-source.ts` to ensure the `entities` array includes `Task` and `Workflow` entities.
    - Confirm database settings (e.g. SQLite file path).

4. **Create or Update the Workflow YAML:**
    - Place a YAML file (e.g. `example_workflow.yml`) in a `workflows/` directory.
    - Define steps, for example:
      ```yaml
      name: "example_workflow"
      steps:
        - taskType: "analysis"
          stepNumber: 1
        - taskType: "notification"
          stepNumber: 2
      ```

### Running the Application

1. **Compile TypeScript (optional if using `ts-node`):**
   ```bash
   npx tsc
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

   If using `ts-node`, this will start the Express.js server and the background worker after database initialization.

3. **Create a Workflow (e.g. via `/analysis`):**
   ```bash
   curl -X POST http://localhost:3000/analysis \
   -H "Content-Type: application/json" \
   -d '{
    "clientId": "client123",
    "geoJson": {
        "type": "Polygon",
        "coordinates": [
            [
                [
                    -63.624885020050996,
                    -10.311050368263523
                ],
                [
                    -63.624885020050996,
                    -10.367865108370523
                ],
                [
                    -63.61278302732815,
                    -10.367865108370523
                ],
                [
                    -63.61278302732815,
                    -10.311050368263523
                ],
                [
                    -63.624885020050996,
                    -10.311050368263523
                ]
            ]
        ]
    }
    }'
   ```

   This will read the configured workflow YAML, create a workflow and tasks, and queue them for processing.

4. **Check Logs:**
    - The worker picks up tasks from `queued` state.
    - `TaskRunner` runs the corresponding job (e.g., data analysis, email notification) and updates states.
    - Once tasks are done, the workflow is marked as `completed`.


### **Coding Challenge Tasks for the Interviewee**

The following tasks must be completed to enhance the backend system:

---

### **1. Add a New Job to Calculate Polygon Area**
**Objective:**  
Create a new job class to calculate the area of a polygon from the GeoJSON provided in the task.

#### **Steps:**
1. Create a new job file `PolygonAreaJob.ts` in the `src/jobs/` directory.
2. Implement the `Job` interface in this new class.
3. Use `@turf/area` to calculate the polygon area from the `geoJson` field in the task.
4. Save the result in the `output` field of the task.

#### **Requirements:**
- The `output` should include the calculated area in square meters.
- Ensure that the job handles invalid GeoJSON gracefully and marks the task as failed.

---

### **2. Add a Job to Generate a Report**
**Objective:**  
Create a new job class to generate a report by aggregating the outputs of multiple tasks in the workflow.

#### **Steps:**
1. Create a new job file `ReportGenerationJob.ts` in the `src/jobs/` directory.
2. Implement the `Job` interface in this new class.
3. Aggregate outputs from all preceding tasks in the workflow into a JSON report. For example:
   ```json
   {
       "workflowId": "<workflow-id>",
       "tasks": [
           { "taskId": "<task-1-id>", "type": "polygonArea", "output": "<area>" },
           { "taskId": "<task-2-id>", "type": "dataAnalysis", "output": "<analysis result>" }
       ],
       "finalReport": "Aggregated data and results"
   }
   ```
4. Save the report as the `output` of the `ReportGenerationJob`.

#### **Requirements:**
- Ensure the job runs only after all preceding tasks are complete.
- Handle cases where tasks fail, and include error information in the report.

---

### **3. Support Interdependent Tasks in Workflows**
**Objective:**  
Modify the system to support workflows with tasks that depend on the outputs of earlier tasks.

#### **Steps:**
1. Update the `Task` entity to include a `dependency` field that references another task
2. Modify the `TaskRunner` to wait for dependent tasks to complete and pass their outputs as inputs to the current task.
3. Extend the workflow YAML format to specify task dependencies (e.g., `dependsOn`).
4. Update the `WorkflowFactory` to parse dependencies and create tasks accordingly.

#### **Requirements:**
- Ensure dependent tasks do not execute until their dependencies are completed.
- Test workflows where tasks are chained through dependencies.

---

### **4. Ensure Final Workflow Results Are Properly Saved**
**Objective:**  
Save the aggregated results of all tasks in the workflow as the `finalResult` field of the `Workflow` entity.

#### **Steps:**
1. Modify the `Workflow` entity to include a `finalResult` field:
2. Aggregate the outputs of all tasks in the workflow after the last task completes.
3. Save the aggregated results in the `finalResult` field.

#### **Requirements:**
- The `finalResult` must include outputs from all completed tasks.
- Handle cases where tasks fail, and include failure information in the final result.

---

### **5. Create an Endpoint for Getting Workflow Status**
**Objective:**  
Implement an API endpoint to retrieve the current status of a workflow.

#### **Endpoint Specification:**
- **URL:** `/workflow/:id/status`
- **Method:** `GET`
- **Response Example:**
   ```json
   {
       "workflowId": "3433c76d-f226-4c91-afb5-7dfc7accab24",
       "status": "in_progress",
       "completedTasks": 3,
       "totalTasks": 5
   }
   ```

#### **Requirements:**
- Include the number of completed tasks and the total number of tasks in the workflow.
- Return a `404` response if the workflow ID does not exist.

---

### **6. Create an Endpoint for Retrieving Workflow Results**
**Objective:**  
Implement an API endpoint to retrieve the final results of a completed workflow.

#### **Endpoint Specification:**
- **URL:** `/workflow/:id/results`
- **Method:** `GET`
- **Response Example:**
   ```json
   {
       "workflowId": "3433c76d-f226-4c91-afb5-7dfc7accab24",
       "status": "completed",
       "finalResult": "Aggregated workflow results go here"
   }
   ```

#### **Requirements:**
- Return the `finalResult` field of the workflow if it is completed.
- Return a `404` response if the workflow ID does not exist.
- Return a `400` response if the workflow is not yet completed.

---

### **Deliverables**
- **Code Implementation:**
   - New jobs: `PolygonAreaJob` and `ReportGenerationJob`.
   - Enhanced workflow support for interdependent tasks.
   - Workflow final results aggregation.
   - New API endpoints for workflow status and results.

- **Documentation:**
   - Update the README file to include instructions for testing the new features.
   - Document the API endpoints with request and response examples.

---

## Notes on the implementation

Quick rundown of what I changed and how to poke at it.

### Folder layout

One concern per folder. The original code had `Task` importing from
`workers/taskRunner` and the runner importing the entity back, just to share
enums; I moved the enums into `src/types/` to break the loop.

```
src/
  config/        env.ts (PORT, poll interval, YAML path)
  types/         TaskStatus, WorkflowStatus, JobOutput
  models/        Task (+ output, errorMessage, self-ref dependency),
                 Workflow (+ name, finalResult), Result
  dtos/          request/response shapes the frontend will consume
  validation/    zod schemas + a validate(schema, source) middleware
  errors/        AppError base + NotFound/BadRequest/Validation
  middleware/    asyncHandler, errorHandler, notFoundHandler
  services/      AnalysisService, WorkflowService, WorkflowFinalizer
  controllers/   thin HTTP -> service adapters
  routes/        analysisRoutes, workflowRoutes, defaultRoute
  jobs/          + PolygonAreaJob, + ReportGenerationJob
  workers/       taskRunner, taskWorker
  workflows/     WorkflowFactory + example_workflow.yml
  data-source.ts, index.ts
```

### YAML grammar

Steps can now declare an optional `dependsOn: <stepNumber>`. The factory
rejects definitions with duplicate step numbers, self-references, missing
dependency targets, or unknown task types.

```yaml
name: "geospatial_workflow"
steps:
  - taskType: "polygonArea"
    stepNumber: 1
  - taskType: "analysis"
    stepNumber: 2
  - taskType: "notification"
    stepNumber: 3
    dependsOn: 2
  - taskType: "reportGeneration"
    stepNumber: 4
    dependsOn: 3
```

Registered task types right now:

- `polygonArea` - area in m² via `@turf/area`
- `analysis` - which country contains the polygon
- `notification` - fake email send (sleeps 250ms)
- `reportGeneration` - aggregates outputs from preceding tasks

If a queued task's dependency is in `failed`, the worker cascades the failure
to the dependent task with `errorMessage: "Cascaded failure: dependency task
failed"`. Otherwise one failed step would leave the workflow hanging forever.

### How the worker picks the next task

One SQL query, no in-memory filtering:

```
WHERE task.status = 'queued'
  AND (task.dependencyId IS NULL OR dep.status = 'completed')
ORDER BY task.stepNumber ASC
```

The runner gets the task with `dependency` and `workflow` joined-and-selected,
so the dependency's `output` is available on `task.dependency.output` when the
job runs. The runner pre-parses it and passes it on the `JobContext` as
`dependencyOutput` so jobs don't have to `JSON.parse` themselves.

### Endpoints

Errors share one envelope:

```json
{ "error": { "code": "NOT_FOUND", "message": "Workflow ... not found" } }
```

`POST /analysis`

```json
{
  "clientId": "client123",
  "geoJson": {
    "type": "Polygon",
    "coordinates": [[
      [-63.624885, -10.311050],
      [-63.624885, -10.367865],
      [-63.612783, -10.367865],
      [-63.612783, -10.311050],
      [-63.624885, -10.311050]
    ]]
  }
}
```

Returns 202 with `{ workflowId, message }`. Body is validated by zod; missing
fields, wrong types, or coordinates that aren't an array of `[number, number]`
get a 400 with per-field details.

`GET /workflow/:id/status`

```json
{
  "workflowId": "...",
  "status": "in_progress",
  "completedTasks": 2,
  "totalTasks": 4
}
```

404 if the id is unknown. Bad-UUID input gives 400 (zod rejects it before the
service is hit).

`GET /workflow/:id/results`

Returns the aggregated `finalResult`:

```json
{
  "workflowId": "...",
  "status": "completed",
  "finalResult": {
    "tasks": [
      { "taskId": "...", "type": "polygonArea",      "status": "completed",
        "output": { "areaSqMeters": 8487462.7 } },
      { "taskId": "...", "type": "analysis",         "status": "completed",
        "output": { "country": "Brazil" } },
      { "taskId": "...", "type": "notification",     "status": "completed",
        "output": { "delivered": true } },
      { "taskId": "...", "type": "reportGeneration", "status": "completed",
        "output": { "workflowId": "...", "tasks": [], "finalReport": "..." } }
    ],
    "summary": { "total": 4, "completed": 4, "failed": 0 }
  }
}
```

404 if the id is unknown, 400 if the workflow isn't completed yet.

### API documentation (Swagger)

Interactive OpenAPI docs are served when the server is running:

- **Swagger UI:** [http://localhost:3000/api-docs](http://localhost:3000/api-docs)
- **Raw spec:** [http://localhost:3000/openapi.yaml](http://localhost:3000/openapi.yaml)

The spec file lives at `openapi.yaml` in the project root. It documents every
route under `src/routes/` (`GET /`, `GET /public/{path}`, `POST /analysis`,
`GET /workflow/{id}/status`, `GET /workflow/{id}/results`) plus `/api-docs` and
`/openapi.yaml`. You can try the JSON endpoints from the UI (e.g. create a
workflow, copy `workflowId`, then call status/results).

### Running it

```bash
npm install
npm start
```

If the `sqlite3` native build dies with a `No module named 'distutils'` error
(Python 3.12+ removed it), install setuptools and rebuild:

```bash
python3 -m pip install --user --break-system-packages setuptools
npm rebuild sqlite3
```

Then:

```bash
curl -X POST http://localhost:3000/analysis \
  -H "Content-Type: application/json" \
  -d '{"clientId":"client123","geoJson":{"type":"Polygon","coordinates":[[[-63.6249,-10.3110],[-63.6249,-10.3679],[-63.6128,-10.3679],[-63.6128,-10.3110],[-63.6249,-10.3110]]]}}'

curl http://localhost:3000/workflow/<id>/status
curl http://localhost:3000/workflow/<id>/results
```

Default poll interval is 1500 ms. Set `WORKER_POLL_INTERVAL_MS=200` for snappier
local runs.

Heads up: `data-source.ts` keeps `dropSchema: true`, so every restart wipes the
DB and any workflowId you held onto.

### Tests

Vitest, in-memory sqlite, no network. Run once:

```bash
npm test
```

Or watch mode:

```bash
npm run test:watch
```

Covers the job implementations, workflow factory validation (including the
`dependsOn` resolution), finalizer status derivation, zod schemas, and the
global error handler. ~37 unit tests, runs in under 3 seconds.

## Further consideration and improvement

This implementation fits a single-process demo. The points below matter if you
extend it toward production or multi-instance deployment.

### Circular dependencies

`WorkflowFactory` rejects self-references and missing `dependsOn` targets, but
not cycles (e.g. step 2 depends on 4 and step 4 depends on 2). At runtime both
tasks stay `queued` forever — a deadlock. Cascade failure only runs when a
dependency is `failed`, not when tasks are mutually blocked.

**Improvement:** detect cycles at YAML load time (topological sort / DFS) and
return `400` with a clear error. Optionally add a runtime deadlock detector for
workflows stuck with only blocked `queued` tasks.

### Multiple workers and regions

The app runs one in-process poller (`taskWorker`) with no task lease or claim.
SQLite is local to the machine. Running several workers against one DB risks
duplicate execution (two pollers read the same `queued` row). Separate regions
with separate DB files do not share workflow state.

**Improvement:** atomic task claiming (`UPDATE … WHERE status = 'queued'`), a
shared database (e.g. Postgres), idempotent jobs, transactional cascade on
failure, and optional per-workflow queue partitioning or events when a
dependency completes.

### Scaling bottlenecks

| Area | Limit today |
|------|-------------|
| Throughput | One task per poll iteration; default 1500 ms poll interval |
| Concurrency | Single worker loop per process; no horizontal-safe locking |
| Storage | SQLite; `dropSchema: true` wipes data on restart |
| Jobs | Long-running work blocks the poller; no dedicated job queue |
| Reports | `ReportGenerationJob` loads all workflow tasks each run |

**Improvement:** job queue + worker pool, Postgres with indexes on
`(status, dependencyId)`, shorter polling or event-driven readiness, stale
`in_progress` recovery via leases, and backpressure on `POST /analysis`.


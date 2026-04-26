# HR Time-Off Microservice
# Gthub Repo: https://github.com/ahsinali-17/hr-service-wizdaa
## Overview
The ExampleHR Time-Off Microservice manages the lifecycle of employee time-off requests while maintaining strict balance integrity.

Because the external Human Capital Management (HCM) system (for example, Workday or SAP) is the definitive source of truth, this microservice acts as an intermediary. It maintains a fast local cache for instant user feedback, while requiring real-time HCM validation before finalizing state changes.

## Setup and Run Instructions

### Prerequisites
- **Node.js**: v18.x or higher
- **npm**: v9.x or higher

### Installation and Execution
1. Install dependencies:
   ```bash
   npm install
   ```
2. Build the TypeScript application:
   ```bash
   npm run build
   ```
3. Start the server in development mode:
   ```bash
   npm run start:dev
   ```

Note: The SQLite database (`database.sqlite`) is auto-generated in the root directory on first run via TypeORM synchronization.

---

## Technical Requirement Document (TRD)

### 1. System Architecture and Tech Stack
- **Framework**: NestJS (TypeScript)
- **Database**: SQLite3 (via TypeORM)
- **Architecture pattern**: Modular monolith/microservice with a strict Controller -> Service -> Repository layering to isolate business logic from transport concerns

### 2. Data Model (Schema)
- **Balance entity**:
  - `id` (PK, int)
  - `employeeId` (varchar, index): Unique employee identifier
  - `locationId` (varchar, index): Supports regional holiday and time-off policies
  - `availableDays` (decimal 5,2): Local cached balance
  - `lastSyncedAt` (timestamp): Freshness marker for local cache
- **TimeOffRequest entity**:
  - `id` (PK, uuid)
  - `employeeId` (varchar, index)
  - `locationId` (varchar)
  - `requestedDays` (decimal 5,2)
  - `status` (enum): `PENDING`, `APPROVED`, `REJECTED`

### 3. Core Workflows and Synchronization Strategy
- **Verify-then-commit protocol (real-time checks)**:
  1. Check local cache first to fail fast when clearly insufficient.
  2. Make a synchronous HTTP call to HCM to validate actual balance.
  3. Commit locally only if HCM responds with `200 OK`.
- **Corpus batch updates (inbound sync)**:
  - Exposes `/time-off/batch-sync` to accept bulk HCM updates (for example, anniversaries or annual refreshes).
  - Performs upsert behavior on the local `Balance` table.

### 4. Challenges and Mitigations
- **Challenge 1: Race conditions and double submissions**
  - **Mitigation**: Database transactions. The read-validate-write flow runs in a TypeORM `QueryRunner` transaction. If any step fails, the full transaction rolls back.
- **Challenge 2: External system volatility (defensive design)**
  - **Mitigation**: HCM failures are expected and handled. On timeout or 5xx response, the service rolls back and returns `503 Service Unavailable` to avoid divergence from source of truth.
- **Challenge 3: Independent HCM updates**
  - **Mitigation**: If HCM changes balance independently, a request can pass local check but fail HCM validation. The service returns `422 Unprocessable Entity` and can trigger asynchronous cache refresh.

---

## Test Strategy and Coverage

Because this project depends on integrity across decoupled systems, testing is critical. The suite emphasizes regression prevention, boundary cases, and external dependency failure modes.

### Mocking Strategy
An injected `HcmMockService` simulates network boundaries, including:
- Variable network latency (100-500 ms)
- Unexpected downtime (simulated 503/504 errors)
- Data mismatch (HCM balance lower than local cache)

### Comprehensive Test Cases

| TC ID | Category | Scenario Description | Expected Outcome |
| :--- | :--- | :--- | :--- |
| **TC-01** | Happy Path | User requests 2 days, local balance is 10, HCM balance is 10. | Status `201 Created`. Local balance reduced to 8. Request marked `APPROVED`. |
| **TC-02** | Boundary | User requests 10 days, local balance is 10, HCM balance is 10. | Status `201 Created`. Local balance reduced to 0. Request marked `APPROVED`. |
| **TC-03** | Validation | User requests 5 days, local balance is 2. | Status `400 Bad Request`. Fails fast locally. HCM is not called. |
| **TC-04** | Sync Disconnect | User requests 5 days. Local balance is 10, but HCM balance was updated independently to 3. | Status `422 Unprocessable Entity`. Transaction rolls back. Local balance remains intact (or triggers auto-sync). |
| **TC-05** | Defensive | HCM is unreachable (simulated 503) during a valid request. | Status `503 Service Unavailable`. Transaction rolls back. Local balance does not decrease. |
| **TC-06** | Concurrency | User double-clicks submit, sending two parallel requests for 10 days (balance is 10). | Request A succeeds. Request B fails with `400 Bad Request` or `422`. Balance never drops below 0. |
| **TC-07** | Batch Sync | HCM pushes an array of 1,000 balance updates (new hires, anniversaries). | Status `201`. Local DB upserts all records; existing records are updated, missing records are created. |
| **TC-08** | Data Types | User submits a negative value or string for `requestedDays`. | Status `400 Bad Request`. DTO validation rejects before business logic. |

---

## Security Considerations
- **Input validation**: All incoming data is validated against explicit types before processing to reduce injection risk.
- **Least privilege**: Database access uses the minimum permissions required for CRUD on designated tables.
- **Atomic operations**: All state changes are atomic to prevent partial-failure corruption.
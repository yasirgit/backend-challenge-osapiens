import "reflect-metadata";
import { DataSource } from "typeorm";
import { Task } from "../../src/models/Task";
import { Workflow } from "../../src/models/Workflow";
import { Result } from "../../src/models/Result";

/**
 * Spins up an isolated in-memory SQLite DataSource for a single test.
 * Each call returns a fresh, schema-synchronised connection.
 */
export async function createTestDataSource(): Promise<DataSource> {
  const ds = new DataSource({
    type: "sqlite",
    database: ":memory:",
    dropSchema: true,
    entities: [Task, Workflow, Result],
    synchronize: true,
    logging: false,
  });
  await ds.initialize();
  return ds;
}

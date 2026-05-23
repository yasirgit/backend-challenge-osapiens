import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
import { Task } from "./Task";
import { WorkflowStatus } from "../types/WorkflowStatus";

/**
 * A workflow is a directed sequence of tasks created from a YAML definition.
 *
 * `finalResult` holds the JSON-serialised aggregate of all task outputs and
 * is populated by `WorkflowFinalizer` once every task has reached a terminal
 * state.
 */
@Entity({ name: "workflows" })
export class Workflow {
  @PrimaryGeneratedColumn("uuid")
  workflowId!: string;

  @Column()
  clientId!: string;

  @Column({ nullable: true })
  name?: string;

  @Column({ type: "varchar", default: WorkflowStatus.Initial })
  status!: WorkflowStatus;

  @Column({ nullable: true, type: "text" })
  finalResult?: string | null;

  @OneToMany(() => Task, (task) => task.workflow)
  tasks!: Task[];
}

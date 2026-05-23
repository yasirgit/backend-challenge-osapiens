import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { Workflow } from "./Workflow";
import { TaskStatus } from "../types/TaskStatus";

/**
 * A single unit of work executed by the background worker.
 *
 * `dependency` is a self-referencing relation that models inter-task ordering
 * within the same workflow. `dependencyId` is denormalised onto the row so
 * the worker can filter ready tasks with a single SQL query.
 */
@Entity({ name: "tasks" })
export class Task {
  @PrimaryGeneratedColumn("uuid")
  taskId!: string;

  @Column()
  clientId!: string;

  @Column("text")
  geoJson!: string;

  @Column({ type: "varchar" })
  status!: TaskStatus;

  @Column({ nullable: true, type: "text" })
  progress?: string | null;

  @Column({ nullable: true })
  resultId?: string;

  @Column({ nullable: true, type: "text" })
  output?: string | null;

  @Column({ nullable: true, type: "text" })
  errorMessage?: string | null;

  @Column()
  taskType!: string;

  @Column({ default: 1 })
  stepNumber!: number;

  @ManyToOne(() => Workflow, (workflow) => workflow.tasks)
  workflow!: Workflow;

  @ManyToOne(() => Task, { nullable: true })
  @JoinColumn({ name: "dependencyId" })
  dependency?: Task | null;

  @Column({ nullable: true })
  dependencyId?: string | null;
}

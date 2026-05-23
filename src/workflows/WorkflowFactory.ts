import * as fs from "fs";
import * as yaml from "js-yaml";
import type { DataSource } from "typeorm";
import { Workflow } from "../models/Workflow";
import { Task } from "../models/Task";
import { TaskStatus } from "../types/TaskStatus";
import { WorkflowStatus } from "../types/WorkflowStatus";
import { isKnownTaskType } from "../jobs/JobFactory";
import { BadRequestError } from "../errors/BadRequestError";

/**
 * Shape of a single step inside a workflow YAML file.
 *
 * `dependsOn` (optional) is the `stepNumber` of another step in the same
 * workflow whose completion gates this one.
 */
interface WorkflowStep {
  taskType: string;
  stepNumber: number;
  dependsOn?: number;
}

interface WorkflowDefinition {
  name: string;
  steps: WorkflowStep[];
}

export class WorkflowFactory {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Reads a workflow definition from disk and materialises a Workflow plus
   * its Tasks. Dependencies are resolved via a `stepNumber -> Task` Map so
   * the second-pass linking is O(n).
   */
  async createWorkflowFromYAML(
    filePath: string,
    clientId: string,
    geoJson: string
  ): Promise<Workflow> {
    const definition = this.loadDefinition(filePath);
    this.validateDefinition(definition);

    const workflowRepository = this.dataSource.getRepository(Workflow);
    const taskRepository = this.dataSource.getRepository(Task);

    const workflow = workflowRepository.create({
      clientId,
      name: definition.name,
      status: WorkflowStatus.Initial,
    });
    const savedWorkflow = await workflowRepository.save(workflow);

    const tasksByStep = new Map<number, Task>();
    const tasks: Task[] = definition.steps.map((step) => {
      const task = taskRepository.create({
        clientId,
        geoJson,
        status: TaskStatus.Queued,
        taskType: step.taskType,
        stepNumber: step.stepNumber,
        workflow: savedWorkflow,
      });
      tasksByStep.set(step.stepNumber, task);
      return task;
    });

    const savedTasks = await taskRepository.save(tasks);
    const savedTasksByStep = new Map<number, Task>();
    for (const saved of savedTasks) {
      savedTasksByStep.set(saved.stepNumber, saved);
    }

    const tasksNeedingDependency: Task[] = [];
    for (const step of definition.steps) {
      if (step.dependsOn === undefined) continue;
      const dependent = savedTasksByStep.get(step.stepNumber);
      const dependency = savedTasksByStep.get(step.dependsOn);
      if (!dependent || !dependency) continue;
      dependent.dependency = dependency;
      dependent.dependencyId = dependency.taskId;
      tasksNeedingDependency.push(dependent);
    }

    if (tasksNeedingDependency.length > 0) {
      await taskRepository.save(tasksNeedingDependency);
    }

    return savedWorkflow;
  }

  private loadDefinition(filePath: string): WorkflowDefinition {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = yaml.load(raw);
    if (!parsed || typeof parsed !== "object") {
      throw new BadRequestError("Workflow YAML is empty or malformed");
    }
    return parsed as WorkflowDefinition;
  }

  private validateDefinition(definition: WorkflowDefinition): void {
    if (!definition.name || typeof definition.name !== "string") {
      throw new BadRequestError("Workflow YAML is missing a `name` field");
    }
    if (!Array.isArray(definition.steps) || definition.steps.length === 0) {
      throw new BadRequestError(
        "Workflow YAML must define at least one step under `steps`"
      );
    }

    const stepNumbers = new Set<number>();
    for (const step of definition.steps) {
      if (typeof step.taskType !== "string" || step.taskType.length === 0) {
        throw new BadRequestError(
          "Every workflow step must declare a non-empty `taskType`"
        );
      }
      if (!isKnownTaskType(step.taskType)) {
        throw new BadRequestError(
          `Unknown taskType "${step.taskType}" in workflow definition`
        );
      }
      if (typeof step.stepNumber !== "number") {
        throw new BadRequestError(
          `Step for taskType "${step.taskType}" is missing a numeric stepNumber`
        );
      }
      if (stepNumbers.has(step.stepNumber)) {
        throw new BadRequestError(
          `Duplicate stepNumber ${step.stepNumber} in workflow definition`
        );
      }
      stepNumbers.add(step.stepNumber);
    }

    for (const step of definition.steps) {
      if (step.dependsOn === undefined) continue;
      if (step.dependsOn === step.stepNumber) {
        throw new BadRequestError(
          `Step ${step.stepNumber} cannot depend on itself`
        );
      }
      if (!stepNumbers.has(step.dependsOn)) {
        throw new BadRequestError(
          `Step ${step.stepNumber} depends on missing step ${step.dependsOn}`
        );
      }
    }
  }
}
